"""Database repository for EIS 44-FZ data."""

from __future__ import annotations

import json
import uuid
from datetime import date
from typing import Any

import structlog
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from eis_worker.config import DbConfig
from eis_worker.parsers.contract import ContractData
from eis_worker.parsers.notification import ProcurementData

logger = structlog.get_logger()


class EisRepository:
    def __init__(self, config: DbConfig | None = None):
        self.config = config or DbConfig()
        self.engine = create_engine(self.config.url, pool_pre_ping=True)
        self.Session = sessionmaker(bind=self.engine)

    def session(self) -> Session:
        return self.Session()

    def upsert_organization(self, session: Session, org_data: dict[str, Any]) -> str | None:
        if not org_data.get("inn") and not org_data.get("full_name"):
            return None

        inn = org_data.get("inn")
        if inn:
            existing = session.execute(
                text("SELECT id FROM organizations WHERE inn = :inn"),
                {"inn": inn},
            ).fetchone()
            if existing:
                session.execute(
                    text("""
                        UPDATE organizations SET
                            full_name = COALESCE(:full_name, full_name),
                            short_name = COALESCE(:short_name, short_name),
                            kpp = COALESCE(:kpp, kpp),
                            region_code = COALESCE(:region_code, region_code),
                            eis_org_id = COALESCE(:eis_org_id, eis_org_id),
                            legal_address = COALESCE(:legal_address, legal_address),
                            updated_at = NOW()
                        WHERE inn = :inn
                    """),
                    {
                        "inn": inn,
                        "full_name": org_data.get("full_name"),
                        "short_name": org_data.get("short_name"),
                        "kpp": org_data.get("kpp"),
                        "region_code": org_data.get("region_code"),
                        "eis_org_id": org_data.get("eis_org_id"),
                        "legal_address": org_data.get("legal_address"),
                    },
                )
                return str(existing[0])

        org_id = str(uuid.uuid4())
        session.execute(
            text("""
                INSERT INTO organizations (id, inn, kpp, ogrn, full_name, short_name,
                    region_code, eis_org_id, legal_address)
                VALUES (:id, :inn, :kpp, :ogrn, :full_name, :short_name,
                    :region_code, :eis_org_id, :legal_address)
                ON CONFLICT (inn) DO UPDATE SET
                    full_name = EXCLUDED.full_name,
                    updated_at = NOW()
                RETURNING id
            """),
            {
                "id": org_id,
                "inn": inn,
                "kpp": org_data.get("kpp"),
                "ogrn": org_data.get("ogrn"),
                "full_name": org_data.get("full_name") or "Неизвестный заказчик",
                "short_name": org_data.get("short_name"),
                "region_code": org_data.get("region_code"),
                "eis_org_id": org_data.get("eis_org_id"),
                "legal_address": org_data.get("legal_address"),
            },
        )
        result = session.execute(
            text("SELECT id FROM organizations WHERE inn = :inn"),
            {"inn": inn},
        ).fetchone()
        return str(result[0]) if result else org_id

    def upsert_procurement(
        self, session: Session, data: ProcurementData, customer_id: str | None
    ) -> str:
        href = f"https://zakupki.gov.ru/epz/order/notice/ea44/view/common-info.html?regNumber={data.reg_number}"

        result = session.execute(
            text("""
                INSERT INTO procurements (
                    reg_number, document_type, procedure_type, status,
                    publish_date, update_date, end_date, name, max_price, currency,
                    customer_id, region_code, placing_way, is_emergency, href, raw_xml
                ) VALUES (
                    :reg_number, :document_type, :procedure_type, :status,
                    :publish_date, :update_date, :end_date, :name, :max_price, :currency,
                    :customer_id, :region_code, :placing_way, :is_emergency, :href, :raw_xml
                )
                ON CONFLICT (reg_number) DO UPDATE SET
                    document_type = EXCLUDED.document_type,
                    procedure_type = EXCLUDED.procedure_type,
                    status = EXCLUDED.status,
                    publish_date = COALESCE(EXCLUDED.publish_date, procurements.publish_date),
                    update_date = EXCLUDED.update_date,
                    end_date = COALESCE(EXCLUDED.end_date, procurements.end_date),
                    name = EXCLUDED.name,
                    max_price = COALESCE(EXCLUDED.max_price, procurements.max_price),
                    customer_id = COALESCE(EXCLUDED.customer_id, procurements.customer_id),
                    region_code = COALESCE(EXCLUDED.region_code, procurements.region_code),
                    placing_way = COALESCE(EXCLUDED.placing_way, procurements.placing_way),
                    raw_xml = EXCLUDED.raw_xml,
                    synced_at = NOW(),
                    updated_at = NOW()
                RETURNING id
            """),
            {
                "reg_number": data.reg_number,
                "document_type": data.document_type,
                "procedure_type": data.procedure_type,
                "status": data.status,
                "publish_date": data.publish_date,
                "update_date": data.update_date,
                "end_date": data.end_date,
                "name": data.name,
                "max_price": data.max_price,
                "currency": data.currency,
                "customer_id": customer_id,
                "region_code": data.region_code,
                "placing_way": data.placing_way,
                "is_emergency": data.is_emergency,
                "href": href,
                "raw_xml": data.raw_xml[:500000] if data.raw_xml else None,
            },
        )
        row = result.fetchone()
        procurement_id = str(row[0])

        if data.lots:
            session.execute(
                text("DELETE FROM procurement_lots WHERE procurement_id = :pid"),
                {"pid": procurement_id},
            )
            for lot in data.lots:
                session.execute(
                    text("""
                        INSERT INTO procurement_lots (
                            procurement_id, lot_number, name, max_price, currency,
                            okpd2_code, okpd2_name
                        ) VALUES (
                            :procurement_id, :lot_number, :name, :max_price, :currency,
                            :okpd2_code, :okpd2_name
                        )
                    """),
                    {
                        "procurement_id": procurement_id,
                        "lot_number": lot.lot_number,
                        "name": lot.name,
                        "max_price": lot.max_price,
                        "currency": lot.currency,
                        "okpd2_code": lot.okpd2_code,
                        "okpd2_name": lot.okpd2_name,
                    },
                )
                if lot.okpd2_code and lot.okpd2_name:
                    session.execute(
                        text("""
                            INSERT INTO okpd2_codes (code, name)
                            VALUES (:code, :name)
                            ON CONFLICT (code) DO NOTHING
                        """),
                        {"code": lot.okpd2_code, "name": lot.okpd2_name},
                    )

        return procurement_id

    def upsert_contract(
        self,
        session: Session,
        data: ContractData,
        customer_id: str | None,
        supplier_id: str | None,
        procurement_id: str | None,
    ) -> str:
        result = session.execute(
            text("""
                INSERT INTO contracts (
                    reg_number, procurement_id, sign_date, publish_date, price, currency,
                    status, customer_id, supplier_id, subject, execution_end_date,
                    region_code, raw_xml
                ) VALUES (
                    :reg_number, :procurement_id, :sign_date, :publish_date, :price, :currency,
                    :status, :customer_id, :supplier_id, :subject, :execution_end_date,
                    :region_code, :raw_xml
                )
                ON CONFLICT (reg_number) DO UPDATE SET
                    price = COALESCE(EXCLUDED.price, contracts.price),
                    status = COALESCE(EXCLUDED.status, contracts.status),
                    subject = COALESCE(EXCLUDED.subject, contracts.subject),
                    synced_at = NOW(),
                    updated_at = NOW()
                RETURNING id
            """),
            {
                "reg_number": data.reg_number,
                "procurement_id": procurement_id,
                "sign_date": data.sign_date,
                "publish_date": data.publish_date,
                "price": data.price,
                "currency": data.currency,
                "status": data.status,
                "customer_id": customer_id,
                "supplier_id": supplier_id,
                "subject": data.subject,
                "execution_end_date": data.execution_end_date,
                "region_code": data.region_code,
                "raw_xml": data.raw_xml[:500000] if data.raw_xml else None,
            },
        )
        return str(result.fetchone()[0])

    def create_sync_job(
        self,
        session: Session,
        job_type: str,
        region_code: str | None = None,
        target_date: date | None = None,
        document_type: str | None = None,
        params: dict | None = None,
    ) -> str:
        job_id = str(uuid.uuid4())
        session.execute(
            text("""
                INSERT INTO sync_jobs (id, job_type, status, region_code, target_date,
                    document_type, params, started_at)
                VALUES (:id, :job_type, 'running', :region_code, :target_date,
                    :document_type, :params::jsonb, NOW())
            """),
            {
                "id": job_id,
                "job_type": job_type,
                "region_code": region_code,
                "target_date": target_date,
                "document_type": document_type,
                "params": json.dumps(params or {}),
            },
        )
        return job_id

    def finish_sync_job(
        self,
        session: Session,
        job_id: str,
        status: str,
        records_found: int = 0,
        records_saved: int = 0,
        error_message: str | None = None,
    ):
        session.execute(
            text("""
                UPDATE sync_jobs SET
                    status = :status,
                    records_found = :records_found,
                    records_saved = :records_saved,
                    error_message = :error_message,
                    finished_at = NOW()
                WHERE id = :id
            """),
            {
                "id": job_id,
                "status": status,
                "records_found": records_found,
                "records_saved": records_saved,
                "error_message": error_message,
            },
        )

    def log_raw_document(
        self,
        session: Session,
        sync_job_id: str,
        file_name: str,
        content_hash: str,
        document_type: str | None = None,
        reg_number: str | None = None,
    ) -> bool:
        result = session.execute(
            text("""
                INSERT INTO raw_documents (sync_job_id, file_name, document_type,
                    reg_number, content_hash)
                VALUES (:sync_job_id, :file_name, :document_type, :reg_number, :content_hash)
                ON CONFLICT (content_hash) DO NOTHING
                RETURNING id
            """),
            {
                "sync_job_id": sync_job_id,
                "file_name": file_name,
                "document_type": document_type,
                "reg_number": reg_number,
                "content_hash": content_hash,
            },
        )
        return result.fetchone() is not None
