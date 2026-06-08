"""Parser for 44-FZ contract XML documents."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import Any
from xml.etree import ElementTree as ET

from eis_worker.parsers.base import (
    detect_document_type,
    find_first,
    find_text,
    get_customer_info,
    parse_date,
    parse_datetime,
    parse_decimal,
    strip_ns,
)


@dataclass
class ContractData:
    reg_number: str
    sign_date: date | None = None
    publish_date: Any = None
    price: Decimal | None = None
    currency: str = "RUB"
    status: str | None = None
    customer: dict[str, Any] = field(default_factory=dict)
    supplier: dict[str, Any] = field(default_factory=dict)
    subject: str | None = None
    execution_end_date: date | None = None
    procurement_reg_number: str | None = None
    region_code: str | None = None
    raw_xml: str = ""


def parse_contract_xml(xml_content: bytes | str) -> ContractData | None:
    if isinstance(xml_content, bytes):
        xml_content = xml_content.decode("utf-8", errors="replace")

    try:
        root = ET.fromstring(xml_content)
    except ET.ParseError:
        return None

    doc_type = detect_document_type(root)
    if doc_type not in ("contract", "contractProcedure", "contractCancel"):
        contract_el = find_first(root, "contract")
        if contract_el is None:
            return None
    else:
        contract_el = find_first(root, "contract")
        if contract_el is None:
            contract_el = root

    reg_number = (
        find_text(contract_el, ".//regNum")
        or find_text(contract_el, ".//contractRegNumber")
        or _find_in_contract(contract_el, "regNum")
        or _find_in_contract(contract_el, "contractRegNumber")
    )
    if not reg_number:
        return None

    customer = get_customer_info(contract_el)

    supplier_el = find_first(contract_el, "supplier")
    if supplier_el is None:
        supplier_el = find_first(contract_el, "suppliers")
    supplier: dict[str, Any] = {}
    if supplier_el is not None:
        org = find_first(supplier_el, "organization")
        if org is None:
            org = supplier_el
        supplier = {
            "inn": _find_in_contract(org, "INN") or _find_in_contract(org, "inn"),
            "kpp": _find_in_contract(org, "KPP") or _find_in_contract(org, "kpp"),
            "full_name": (
                _find_in_contract(org, "fullName")
                or _find_in_contract(org, "organizationName")
                or _find_in_contract(org, "name")
            ),
        }

    return ContractData(
        reg_number=reg_number,
        sign_date=parse_date(
            find_text(contract_el, ".//signDate")
            or _find_in_contract(contract_el, "signDate")
        ),
        publish_date=parse_datetime(
            find_text(contract_el, ".//publishDate")
            or _find_in_contract(contract_el, "publishDate")
        ),
        price=parse_decimal(
            find_text(contract_el, ".//price")
            or find_text(contract_el, ".//contractPrice")
            or _find_in_contract(contract_el, "price")
            or _find_in_contract(contract_el, "contractPrice")
        ),
        currency=_find_in_contract(contract_el, "currency") or "RUB",
        status=_find_in_contract(contract_el, "currentContractStage")
        or _find_in_contract(contract_el, "contractStatus"),
        customer=customer,
        supplier=supplier,
        subject=(
            find_text(contract_el, ".//contractSubject")
            or _find_in_contract(contract_el, "contractSubject")
            or _find_in_contract(contract_el, "subject")
        ),
        execution_end_date=parse_date(
            find_text(contract_el, ".//executionPeriod/endDate")
            or _find_in_contract(contract_el, "endDate")
        ),
        procurement_reg_number=(
            find_text(contract_el, ".//purchaseNumber")
            or _find_in_contract(contract_el, "purchaseNumber")
        ),
        region_code=customer.get("region_code"),
        raw_xml=xml_content,
    )


def _find_in_contract(root: ET.Element, tag: str) -> str | None:
    for el in root.iter():
        if strip_ns(el.tag) == tag and el.text:
            return el.text.strip()
    return None
