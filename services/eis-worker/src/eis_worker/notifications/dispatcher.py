"""Notification dispatcher - queue matches and trigger delivery."""

from __future__ import annotations

import os

import httpx
import structlog
from sqlalchemy import text

from eis_worker.db.repository import EisRepository

logger = structlog.get_logger()

DISPATCH_URL = os.environ.get(
    "NOTIFICATION_DISPATCH_URL", "http://localhost:3000/api/v1/notifications/dispatch"
)
DISPATCH_SECRET = os.environ.get("NOTIFICATION_DISPATCH_SECRET", "")


class NotificationDispatcher:
    def __init__(self, repository: EisRepository | None = None):
        self.repo = repository or EisRepository()

    def queue_for_procurement(self, procurement_id: str) -> int:
        """Match procurement against user profiles and queue notifications."""
        with self.repo.session() as session:
            procurement = session.execute(
                text("""
                    SELECT id, name, region_code, max_price::text, procedure_type
                    FROM procurements WHERE id = :id
                """),
                {"id": procurement_id},
            ).fetchone()

            if not procurement:
                return 0

            profiles = session.execute(
                text("""
                    SELECT id, user_id, include_keywords, exclude_keywords,
                           region_codes, okpd2_codes, min_price::text, max_price::text,
                           procedure_types, notify_telegram, notify_vkteams
                    FROM user_search_profiles WHERE is_active = TRUE
                """)
            ).fetchall()

            name_lower = procurement.name.lower()
            okpd2_rows = session.execute(
                text("""
                    SELECT DISTINCT okpd2_code FROM procurement_lots
                    WHERE procurement_id = :id AND okpd2_code IS NOT NULL
                """),
                {"id": procurement_id},
            ).fetchall()
            okpd2_codes = [r.okpd2_code for r in okpd2_rows]
            queued = 0

            for profile in profiles:
                if not self._matches(procurement, name_lower, okpd2_codes, profile):
                    continue

                platforms = []
                if profile.notify_telegram:
                    platforms.append("telegram")
                if profile.notify_vkteams:
                    platforms.append("vkteams")

                for platform in platforms:
                    result = session.execute(
                        text("""
                            INSERT INTO user_notifications
                                (user_id, profile_id, procurement_id, platform, status)
                            VALUES (:user_id, :profile_id, :procurement_id, :platform, 'pending')
                            ON CONFLICT (user_id, profile_id, procurement_id, platform) DO NOTHING
                            RETURNING id
                        """),
                        {
                            "user_id": str(profile.user_id),
                            "profile_id": str(profile.id),
                            "procurement_id": procurement_id,
                            "platform": platform,
                        },
                    )
                    if result.fetchone():
                        queued += 1

            session.commit()
            return queued

    def _matches(self, procurement, name_lower: str, okpd2_codes: list, profile) -> bool:
        has_filters = (
            profile.region_codes
            or profile.include_keywords
            or profile.okpd2_codes
            or profile.procedure_types
            or profile.min_price
            or profile.max_price
        )
        if not has_filters:
            return False

        if profile.region_codes:
            if not procurement.region_code or procurement.region_code not in profile.region_codes:
                return False

        if profile.procedure_types:
            if (
                not procurement.procedure_type
                or procurement.procedure_type not in profile.procedure_types
            ):
                return False

        if profile.min_price:
            price = float(procurement.max_price or 0)
            if price < float(profile.min_price):
                return False

        if profile.max_price:
            price = float(procurement.max_price or 1e18)
            if price > float(profile.max_price):
                return False

        for kw in profile.include_keywords or []:
            if kw.lower() not in name_lower:
                return False

        for kw in profile.exclude_keywords or []:
            if kw.lower() in name_lower:
                return False

        if profile.okpd2_codes:
            if okpd2_codes:
                has_okpd2 = any(
                    any(pc.startswith(c) or c.startswith(pc) for pc in okpd2_codes)
                    for c in profile.okpd2_codes
                )
                if not has_okpd2:
                    return False

        return True

    def dispatch_pending(self) -> dict:
        """Trigger Next.js notification dispatcher."""
        headers = {}
        if DISPATCH_SECRET:
            headers["Authorization"] = f"Bearer {DISPATCH_SECRET}"

        try:
            with httpx.Client(timeout=60) as client:
                response = client.post(DISPATCH_URL, headers=headers)
                if response.status_code == 200:
                    return response.json()
        except Exception as e:
            logger.error("dispatch_failed", error=str(e))

        return {"sent": 0, "failed": 0}
