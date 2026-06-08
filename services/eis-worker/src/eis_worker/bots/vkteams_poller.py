"""VK Teams bot event poller (long polling)."""

from __future__ import annotations

import json
import os
import time
from typing import Any

import httpx
import structlog

logger = structlog.get_logger()

VKTEAMS_API = os.environ.get("VKTEAMS_API_URL", "https://api.icq.net/bot/v1")
VKTEAMS_TOKEN = os.environ.get("VKTEAMS_BOT_TOKEN", "")
EVENTS_FORWARD_URL = os.environ.get("VKTEAMS_EVENTS_FORWARD_URL", "http://localhost:3000/api/vkteams/events")
WEBHOOK_SECRET = os.environ.get("VKTEAMS_WEBHOOK_SECRET", "")


def poll_events(poll_time: int = 60, last_event_id: int = 0) -> tuple[list[dict[str, Any]], int]:
    """Poll VK Teams for new events."""
    if not VKTEAMS_TOKEN:
        logger.warning("vkteams_token_missing")
        return [], last_event_id

    params = {
        "token": VKTEAMS_TOKEN,
        "lastEventId": last_event_id,
        "pollTime": poll_time,
    }

    with httpx.Client(timeout=poll_time + 10) as client:
        response = client.get(f"{VKTEAMS_API}/events/get", params=params)

    if response.status_code != 200:
        logger.error("vkteams_poll_failed", status=response.status_code, body=response.text[:200])
        return [], last_event_id

    data = response.json()
    events = data.get("events", [])
    new_last_id = data.get("lastEventId", last_event_id)

    return events, new_last_id


def forward_events(events: list[dict[str, Any]]) -> bool:
    """Forward events to Next.js handler."""
    if not events:
        return True

    headers = {"Content-Type": "application/json"}
    if WEBHOOK_SECRET:
        headers["x-vkteams-secret"] = WEBHOOK_SECRET

    with httpx.Client(timeout=30) as client:
        response = client.post(
            EVENTS_FORWARD_URL,
            json={"events": events},
            headers=headers,
        )

    if response.status_code != 200:
        logger.error("forward_failed", status=response.status_code)
        return False

    return True


def run_poller(poll_time: int = 60):
    """Run continuous VK Teams event polling loop."""
    last_event_id = 0
    logger.info("vkteams_poller_started", forward_url=EVENTS_FORWARD_URL)

    while True:
        try:
            events, last_event_id = poll_events(poll_time, last_event_id)
            if events:
                logger.info("vkteams_events_received", count=len(events))
                forward_events(events)
        except Exception as e:
            logger.error("vkteams_poll_error", error=str(e))
            time.sleep(5)
