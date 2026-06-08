import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class EisConfig:
    token: str = field(default_factory=lambda: os.environ.get("EIS_TOKEN", ""))
    soap_url: str = field(
        default_factory=lambda: os.environ.get(
            "EIS_SOAP_URL",
            "https://int.zakupki.gov.ru/eis-integration/services/getDocsIP",
        )
    )
    request_timeout: int = field(
        default_factory=lambda: int(os.environ.get("EIS_REQUEST_TIMEOUT", "60"))
    )
    archive_timeout: int = field(
        default_factory=lambda: int(os.environ.get("EIS_ARCHIVE_TIMEOUT", "300"))
    )
    mode: str = field(default_factory=lambda: os.environ.get("EIS_MODE", "PROD"))


@dataclass(frozen=True)
class DbConfig:
    url: str = field(
        default_factory=lambda: os.environ.get(
            "DATABASE_URL",
            "postgresql://eis:eis_dev_password@localhost:5432/eis_44fz",
        )
    )


@dataclass(frozen=True)
class RedisConfig:
    url: str = field(
        default_factory=lambda: os.environ.get("REDIS_URL", "redis://localhost:6379/0")
    )


# 44-FZ PRIZ subsystem document types for bulk sync
FZ44_NOTIFICATION_TYPES: list[str] = [
    "epNotificationEF2020",
    "epNotificationEZK2020",
    "epNotificationEOK2020",
    "epNotificationEZT2020",
    "epNotificationEOKOU",
    "epNotificationEOKD",
    "epNotificationEZakA",
    "epNotificationEZakK",
    "epNotificationEZakKD",
    "epNotificationEZakKOU",
    "epNotificationEZakKDM",
    "epNotificationEZakKOU",
    "epNotificationEZP",
    "epNotificationEF",
    "epNotificationEZK",
    "epNotificationEOK",
    "epNotificationEZT",
    "epNotificationEZakA2020",
    "epNotificationEZakK2020",
    "epNotificationEZakKD2020",
    "epNotificationEZakKOU2020",
    "epNotificationEZakKDM2020",
    "epNotificationEZP2020",
    "epNotificationCancel",
    "epNotificationCancelFailure",
    "epProtocolEF2020Final",
    "epProtocolEZK2020Final",
    "epProtocolEOK2020Final",
]

FZ44_CONTRACT_TYPES: list[str] = [
    "contract",
    "contractProcedure",
    "contractCancel",
]

# Procedure type mapping from document type
PROCEDURE_TYPE_MAP: dict[str, str] = {
    "epNotificationEF2020": "EA44",
    "epNotificationEF": "EA44",
    "epNotificationEZK2020": "EZK44",
    "epNotificationEZK": "EZK44",
    "epNotificationEOK2020": "EOK44",
    "epNotificationEOK": "EOK44",
    "epNotificationEZT2020": "EZT44",
    "epNotificationEZT": "EZT44",
    "epNotificationEOKOU": "EOKOU44",
    "epNotificationEOKD": "EOKD44",
    "epNotificationEZakA2020": "EZakA44",
    "epNotificationEZakK2020": "EZakK44",
}

# All Russian region codes
ALL_REGION_CODES: list[str] = [
    f"{i:02d}" for i in range(1, 100) if i not in (84, 85, 88, 90, 93, 94, 95, 96, 97, 98)
] + ["99"]
