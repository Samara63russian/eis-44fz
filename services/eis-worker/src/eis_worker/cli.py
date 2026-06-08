"""CLI for EIS 44-FZ worker."""

from __future__ import annotations

import json
import sys
from datetime import date, datetime

import click
import structlog

from eis_worker.config import ALL_REGION_CODES, FZ44_NOTIFICATION_TYPES
from eis_worker.soap.client import EisSoapClient, EisSoapError
from eis_worker.sync.orchestrator import SyncOrchestrator

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.add_log_level,
        structlog.dev.ConsoleRenderer(),
    ],
    wrapper_class=structlog.make_filtering_bound_logger(20),
)


@click.group()
def cli():
    """EIS 44-FZ procurement data ingestion worker."""


@cli.command()
@click.option("--region", "-r", required=True, help="Region code (e.g. 77 for Moscow)")
@click.option("--date", "-d", required=True, help="Date in YYYY-MM-DD format")
@click.option(
    "--document-type",
    "-t",
    default=None,
    help="Document type (default: all notification types)",
)
def sync_region(region: str, date: str, document_type: str | None):
    """Sync procurements for a region and date."""
    target_date = datetime.strptime(date, "%Y-%m-%d").date()
    doc_types = [document_type] if document_type else None

    orchestrator = SyncOrchestrator()
    result = orchestrator.sync_region_date(region, target_date, doc_types)
    click.echo(json.dumps(result, ensure_ascii=False, indent=2))


@cli.command()
@click.option("--reestr-number", "-n", required=True, help="Registry number")
def sync_one(reestr_number: str):
    """Sync a single procurement by registry number."""
    orchestrator = SyncOrchestrator()
    try:
        result = orchestrator.sync_reestr_number(reestr_number)
        click.echo(json.dumps(result, ensure_ascii=False, indent=2))
    except EisSoapError as e:
        click.echo(f"Error: {e}", err=True)
        sys.exit(1)


@cli.command()
@click.option("--days", "-d", default=1, help="Days back to sync")
@click.option("--regions", "-r", default=None, help="Comma-separated region codes")
def sync_all(days: int, regions: str | None):
    """Sync all regions for the last N days."""
    region_list = regions.split(",") if regions else None
    orchestrator = SyncOrchestrator()
    result = orchestrator.sync_all_regions(days_back=days, regions=region_list)
    click.echo(json.dumps(result, ensure_ascii=False, indent=2))


@cli.command()
@click.option("--region", "-r", required=True)
@click.option("--date", "-d", required=True)
def sync_contracts(region: str, date: str):
    """Sync contracts (RPEC) for a region and date."""
    target_date = datetime.strptime(date, "%Y-%m-%d").date()
    orchestrator = SyncOrchestrator()
    result = orchestrator.sync_contracts_region_date(region, target_date)
    click.echo(json.dumps(result, ensure_ascii=False, indent=2))


@cli.command()
def test_connection():
    """Test SOAP connection to EIS (requires EIS_TOKEN)."""
    client = EisSoapClient()
    if not client.config.token:
        click.echo("ERROR: EIS_TOKEN not set", err=True)
        sys.exit(1)

    click.echo(f"SOAP URL: {client.config.soap_url}")
    click.echo("Testing with region=77, date=yesterday, type=epNotificationEF2020...")

    yesterday = date.today().isoformat()
    try:
        result = client.get_docs_by_org_region("77", "epNotificationEF2020", yesterday)
        click.echo(f"SUCCESS: archive URL received")
        click.echo(f"  URL: {result.archive_url[:80]}...")
    except EisSoapError as e:
        click.echo(f"SOAP Error: {e}", err=True)
        if e.raw_response:
            click.echo(f"Response: {e.raw_response[:500]}", err=True)
        sys.exit(1)


@cli.command()
def list_document_types():
    """List supported 44-FZ notification document types."""
    for dt in FZ44_NOTIFICATION_TYPES:
        click.echo(dt)


@cli.command()
def list_regions():
    """List all Russian region codes."""
    for code in ALL_REGION_CODES:
        click.echo(code)


@cli.command()
@click.option("--days", "-d", default=1, help="Days back to sync")
def daily_sync(days: int):
    """Run daily sync (priority regions first, top 5 doc types)."""
    from eis_worker.sync.scheduler import run_daily_sync

    result = run_daily_sync(days_back=days)
    click.echo(json.dumps(result, ensure_ascii=False, indent=2))


@cli.command()
@click.option("--poll-time", "-t", default=60, help="Poll timeout in seconds")
def vkteams_poll(poll_time: int):
    """Run VK Teams bot event poller (long polling)."""
    from eis_worker.bots.vkteams_poller import run_poller

    click.echo(f"Starting VK Teams poller (poll_time={poll_time}s)...")
    run_poller(poll_time=poll_time)


@cli.command()
def dispatch_notifications():
    """Dispatch pending user notifications."""
    from eis_worker.notifications.dispatcher import NotificationDispatcher

    dispatcher = NotificationDispatcher()
    result = dispatcher.dispatch_pending()
    click.echo(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    cli()
