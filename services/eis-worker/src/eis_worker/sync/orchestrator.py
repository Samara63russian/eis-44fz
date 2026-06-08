"""Sync orchestrator for EIS 44-FZ data ingestion."""

from __future__ import annotations

import time
from datetime import date, timedelta

import structlog

from eis_worker.config import ALL_REGION_CODES, FZ44_CONTRACT_TYPES, FZ44_NOTIFICATION_TYPES
from eis_worker.db.repository import EisRepository
from eis_worker.parsers.contract import parse_contract_xml
from eis_worker.parsers.notification import parse_notification_xml
from eis_worker.notifications.dispatcher import NotificationDispatcher
from eis_worker.soap.client import EisSoapClient, EisSoapError

logger = structlog.get_logger()


class SyncOrchestrator:
    def __init__(
        self,
        soap_client: EisSoapClient | None = None,
        repository: EisRepository | None = None,
        rate_limit_delay: float = 1.5,
    ):
        self.soap = soap_client or EisSoapClient()
        self.repo = repository or EisRepository()
        self.notifier = NotificationDispatcher(self.repo)
        self.rate_limit_delay = rate_limit_delay

    def sync_region_date(
        self,
        region_code: str,
        target_date: date,
        document_types: list[str] | None = None,
        subsystem: str = "PRIZ",
    ) -> dict:
        """Sync all document types for a region on a specific date."""
        doc_types = document_types or FZ44_NOTIFICATION_TYPES
        total_found = 0
        total_saved = 0
        errors: list[str] = []

        for doc_type in doc_types:
            try:
                found, saved = self._sync_single(
                    region_code=region_code,
                    target_date=target_date,
                    document_type=doc_type,
                    subsystem=subsystem,
                )
                total_found += found
                total_saved += saved
            except EisSoapError as e:
                msg = f"{doc_type}: {e}"
                logger.warning("sync_doc_type_failed", error=msg)
                errors.append(msg)
            except Exception as e:
                msg = f"{doc_type}: {type(e).__name__}: {e}"
                logger.error("sync_unexpected_error", error=msg)
                errors.append(msg)

            time.sleep(self.rate_limit_delay)

        return {
            "region": region_code,
            "date": str(target_date),
            "found": total_found,
            "saved": total_saved,
            "errors": errors,
        }

    def _sync_single(
        self,
        region_code: str,
        target_date: date,
        document_type: str,
        subsystem: str = "PRIZ",
    ) -> tuple[int, int]:
        with self.repo.session() as session:
            job_id = self.repo.create_sync_job(
                session,
                job_type="region_date",
                region_code=region_code,
                target_date=target_date,
                document_type=document_type,
            )
            session.commit()

        try:
            documents = self.soap.fetch_by_region(
                region_code=region_code,
                document_type=document_type,
                exact_date=target_date.isoformat(),
            )
        except EisSoapError as e:
            with self.repo.session() as session:
                self.repo.finish_sync_job(session, job_id, "failed", error_message=str(e))
                session.commit()
            raise

        found = len(documents)
        saved = 0

        new_procurement_ids: list[str] = []

        with self.repo.session() as session:
            for doc in documents:
                is_new = self.repo.log_raw_document(
                    session,
                    job_id,
                    doc.file_name,
                    doc.content_hash,
                    document_type=document_type,
                )
                if not is_new:
                    continue

                proc_id = self._process_document(session, doc.content, subsystem)
                if proc_id:
                    saved += 1
                    new_procurement_ids.append(proc_id)

            self.repo.finish_sync_job(session, job_id, "completed", found, saved)
            session.commit()

        queued = 0
        for proc_id in new_procurement_ids:
            queued += self.notifier.queue_for_procurement(proc_id)

        if queued > 0:
            self.notifier.dispatch_pending()

        logger.info(
            "sync_completed",
            region=region_code,
            date=str(target_date),
            document_type=document_type,
            found=found,
            saved=saved,
            notifications_queued=queued,
        )
        return found, saved

    def _process_document(self, session, content: bytes, subsystem: str) -> str | None:
        procurement = parse_notification_xml(content)
        if procurement:
            customer_id = None
            if procurement.customer:
                customer_id = self.repo.upsert_organization(session, procurement.customer)
            return self.repo.upsert_procurement(session, procurement, customer_id)

        contract = parse_contract_xml(content)
        if contract:
            customer_id = None
            supplier_id = None
            if contract.customer:
                customer_id = self.repo.upsert_organization(session, contract.customer)
            if contract.supplier:
                supplier_id = self.repo.upsert_organization(session, contract.supplier)

            procurement_id = None
            if contract.procurement_reg_number:
                row = session.execute(
                    __import__("sqlalchemy").text(
                        "SELECT id FROM procurements WHERE reg_number = :rn"
                    ),
                    {"rn": contract.procurement_reg_number},
                ).fetchone()
                if row:
                    procurement_id = str(row[0])

            self.repo.upsert_contract(
                session, contract, customer_id, supplier_id, procurement_id
            )

        return None

    def sync_reestr_number(self, reestr_number: str) -> dict:
        """Sync a single procurement by registry number."""
        with self.repo.session() as session:
            job_id = self.repo.create_sync_job(
                session,
                job_type="reestr_number",
                params={"reestr_number": reestr_number},
            )
            session.commit()

        try:
            documents = self.soap.fetch_by_reestr_number(reestr_number)
        except EisSoapError as e:
            with self.repo.session() as session:
                self.repo.finish_sync_job(session, job_id, "failed", error_message=str(e))
                session.commit()
            raise

        saved = 0
        new_procurement_ids: list[str] = []
        with self.repo.session() as session:
            for doc in documents:
                self.repo.log_raw_document(
                    session, job_id, doc.file_name, doc.content_hash
                )
                proc_id = self._process_document(session, doc.content, "PRIZ")
                if proc_id:
                    saved += 1
                    new_procurement_ids.append(proc_id)
            self.repo.finish_sync_job(session, job_id, "completed", len(documents), saved)
            session.commit()

        queued = sum(self.notifier.queue_for_procurement(pid) for pid in new_procurement_ids)
        if queued > 0:
            self.notifier.dispatch_pending()

        return {"reestr_number": reestr_number, "found": len(documents), "saved": saved, "notifications_queued": queued}

    def sync_all_regions(
        self,
        days_back: int = 1,
        regions: list[str] | None = None,
        document_types: list[str] | None = None,
    ) -> dict:
        """Full sync across all regions for the last N days."""
        target_regions = regions or ALL_REGION_CODES
        results = []
        grand_found = 0
        grand_saved = 0

        for day_offset in range(days_back):
            target_date = date.today() - timedelta(days=day_offset + 1)
            for region in target_regions:
                result = self.sync_region_date(region, target_date, document_types)
                results.append(result)
                grand_found += result["found"]
                grand_saved += result["saved"]

        return {
            "days_back": days_back,
            "regions_count": len(target_regions),
            "total_found": grand_found,
            "total_saved": grand_saved,
            "details": results,
        }

    def sync_contracts_region_date(
        self, region_code: str, target_date: date
    ) -> dict:
        """Sync contracts (RPEC subsystem) for a region and date."""
        return self.sync_region_date(
            region_code=region_code,
            target_date=target_date,
            document_types=FZ44_CONTRACT_TYPES,
            subsystem="RPEC",
        )
