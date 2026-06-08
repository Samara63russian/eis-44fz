"""Parser for 44-FZ procurement notification XML documents."""

from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any
from xml.etree import ElementTree as ET

from eis_worker.config import PROCEDURE_TYPE_MAP
from eis_worker.parsers.base import (
    detect_document_type,
    find_all,
    find_first,
    find_text,
    get_customer_info,
    parse_datetime,
    parse_decimal,
    strip_ns,
)


@dataclass
class LotData:
    lot_number: int
    name: str | None = None
    max_price: Decimal | None = None
    currency: str = "RUB"
    okpd2_code: str | None = None
    okpd2_name: str | None = None


@dataclass
class ProcurementData:
    reg_number: str
    document_type: str
    procedure_type: str | None = None
    status: str | None = None
    publish_date: Any = None
    update_date: Any = None
    end_date: Any = None
    name: str = ""
    max_price: Decimal | None = None
    currency: str = "RUB"
    customer: dict[str, Any] = field(default_factory=dict)
    region_code: str | None = None
    placing_way: str | None = None
    is_emergency: bool = False
    lots: list[LotData] = field(default_factory=list)
    raw_xml: str = ""


def parse_notification_xml(xml_content: bytes | str) -> ProcurementData | None:
    if isinstance(xml_content, bytes):
        xml_content = xml_content.decode("utf-8", errors="replace")

    try:
        root = ET.fromstring(xml_content)
    except ET.ParseError:
        return None

    doc_type = detect_document_type(root)

    if doc_type in ("contract", "contractProcedure", "contractCancel"):
        return None

    if "Cancel" in doc_type or "Protocol" in doc_type:
        return _parse_cancel_or_protocol(root, doc_type, xml_content)

    notification = _find_notification_element(root)
    if notification is None:
        return None

    reg_number = (
        find_text(notification, ".//purchaseNumber")
        or find_text(notification, ".//regNumber")
        or _find_in_notification(notification, "purchaseNumber")
        or _find_in_notification(notification, "regNumber")
    )
    if not reg_number:
        return None

    customer = get_customer_info(notification)
    region_code = customer.get("region_code")

  # Extract purchase object info
    purchase_obj = find_first(notification, "purchaseObjectInfo")
    if purchase_obj is None:
        purchase_obj = find_first(notification, "purchaseObjectsInfo")
    name = (
        find_text(notification, ".//purchaseObjectInfo")
        or find_text(notification, ".//name")
        or _find_in_notification(notification, "purchaseObjectInfo")
        or _find_in_notification(notification, "name")
        or ""
    )

    max_price = parse_decimal(
        find_text(notification, ".//maxPrice")
        or _find_in_notification(notification, "maxPrice")
    )

    lots = _parse_lots(notification)

    if not max_price and lots:
        total = sum(lot.max_price or Decimal(0) for lot in lots)
        if total > 0:
            max_price = total

    placing_way_el = find_first(notification, "placingWay")
    if placing_way_el is None:
        placing_way_el = find_first(notification, "placingWayInfo")
    placing_way = None
    if placing_way_el is not None:
        placing_way = (
            find_text(placing_way_el, ".//name")
            or _find_in_notification(placing_way_el, "name")
            or placing_way_el.text
        )

    return ProcurementData(
        reg_number=reg_number,
        document_type=doc_type,
        procedure_type=PROCEDURE_TYPE_MAP.get(doc_type),
        status=_find_in_notification(notification, "purchaseStatusName")
        or _find_in_notification(notification, "docStatus"),
        publish_date=parse_datetime(
            find_text(notification, ".//docPublishDate")
            or _find_in_notification(notification, "docPublishDate")
            or find_text(notification, ".//publishDate")
        ),
        update_date=parse_datetime(
            find_text(notification, ".//docDate")
            or _find_in_notification(notification, "docDate")
        ),
        end_date=parse_datetime(
            find_text(notification, ".//collectingEndDate")
            or _find_in_notification(notification, "collectingEndDate")
            or find_text(notification, ".//endDate")
        ),
        name=name[:4000] if name else f"Закупка {reg_number}",
        max_price=max_price,
        currency=_find_in_notification(notification, "currency") or "RUB",
        customer=customer,
        region_code=region_code,
        placing_way=placing_way,
        is_emergency=_find_in_notification(notification, "isEmergency") == "true",
        lots=lots,
        raw_xml=xml_content,
    )


def _find_notification_element(root: ET.Element) -> ET.Element | None:
    for tag in (
        "epNotificationEF2020",
        "epNotificationEZK2020",
        "epNotificationEOK2020",
        "epNotificationEZT2020",
        "epNotificationEOKOU",
        "epNotificationEOKD",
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
        "notification",
        "purchaseNotice",
    ):
        el = find_first(root, tag)
        if el is not None:
            return el
    return root


def _find_in_notification(root: ET.Element, tag: str) -> str | None:
    for el in root.iter():
        if strip_ns(el.tag) == tag and el.text:
            return el.text.strip()
    return None


def _parse_lots(notification: ET.Element) -> list[LotData]:
    lots: list[LotData] = []
    lot_elements = find_all(notification, "lot") or find_all(notification, "purchaseObject")

    for i, lot_el in enumerate(lot_elements, start=1):
        lot_num_text = _find_in_notification(lot_el, "lotNumber") or str(i)
        try:
            lot_number = int(lot_num_text)
        except ValueError:
            lot_number = i

        okpd2_code = None
        okpd2_name = None
        okpd2_el = find_first(lot_el, "OKPD2")
        if okpd2_el is None:
            okpd2_el = find_first(lot_el, "okpd2")
        if okpd2_el is not None:
            okpd2_code = _find_in_notification(okpd2_el, "code") or okpd2_el.findtext("code")
            okpd2_name = _find_in_notification(okpd2_el, "name") or okpd2_el.findtext("name")

        lots.append(
            LotData(
                lot_number=lot_number,
                name=_find_in_notification(lot_el, "name") or _find_in_notification(lot_el, "subject"),
                max_price=parse_decimal(
                    _find_in_notification(lot_el, "maxPrice")
                    or _find_in_notification(lot_el, "price")
                ),
                okpd2_code=okpd2_code,
                okpd2_name=okpd2_name,
            )
        )

    return lots


def _parse_cancel_or_protocol(
    root: ET.Element, doc_type: str, xml_content: str
) -> ProcurementData | None:
    reg_number = None
    for tag in ("purchaseNumber", "regNumber", "reestrNumber"):
        val = _find_in_notification(root, tag)
        if val:
            reg_number = val
            break

    if not reg_number:
        return None

    return ProcurementData(
        reg_number=reg_number,
        document_type=doc_type,
        name=f"{doc_type} {reg_number}",
        raw_xml=xml_content,
    )
