"""Cron-style scheduler for daily EIS 44-FZ sync."""

from __future__ import annotations

import time
from datetime import date, timedelta

import structlog

from eis_worker.config import ALL_REGION_CODES, FZ44_NOTIFICATION_TYPES
from eis_worker.sync.orchestrator import SyncOrchestrator

logger = structlog.get_logger()


def run_daily_sync(
    days_back: int = 1,
    regions: list[str] | None = None,
    priority_regions: list[str] | None = None,
) -> dict:
    """
    Run daily sync for all regions.

    Priority regions (e.g. Moscow, SPb) are synced first.
    """
    orchestrator = SyncOrchestrator()
    target_regions = regions or ALL_REGION_CODES

    if priority_regions:
        ordered = priority_regions + [r for r in target_regions if r not in priority_regions]
    else:
        ordered = ["77", "78"] + [r for r in target_regions if r not in ("77", "78")]

    summary = {"regions": 0, "found": 0, "saved": 0, "errors": []}

    for day_offset in range(days_back):
        target_date = date.today() - timedelta(days=day_offset + 1)
        logger.info("daily_sync_start", date=str(target_date), regions=len(ordered))

        for region in ordered:
            try:
                result = orchestrator.sync_region_date(
                    region_code=region,
                    target_date=target_date,
                    document_types=FZ44_NOTIFICATION_TYPES[:5],
                )
                summary["regions"] += 1
                summary["found"] += result["found"]
                summary["saved"] += result["saved"]
                if result["errors"]:
                    summary["errors"].extend(result["errors"])
            except Exception as e:
                summary["errors"].append(f"{region}/{target_date}: {e}")
                logger.error("region_sync_failed", region=region, error=str(e))

            time.sleep(2.0)

    logger.info("daily_sync_complete", **{k: v for k, v in summary.items() if k != "errors"})
    return summary
