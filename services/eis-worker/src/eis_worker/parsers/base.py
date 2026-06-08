"""Base XML parsing utilities for EIS 44-FZ documents."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Any
from xml.etree import ElementTree as ET


def strip_ns(tag: str) -> str:
    return tag.split("}")[-1] if "}" in tag else tag


def find_text(root: ET.Element, *paths: str) -> str | None:
    for path in paths:
        el = root.find(path)
        if el is not None and el.text:
            return el.text.strip()
        # Try without namespace
        for child in root.iter():
            if strip_ns(child.tag) == path.split("/")[-1] and child.text:
                return child.text.strip()
    return None


def find_all(root: ET.Element, tag_name: str) -> list[ET.Element]:
    return [el for el in root.iter() if strip_ns(el.tag) == tag_name]


def find_first(root: ET.Element, tag_name: str) -> ET.Element | None:
    for el in root.iter():
        if strip_ns(el.tag) == tag_name:
            return el
    return None


def parse_decimal(value: str | None) -> Decimal | None:
    if not value:
        return None
    try:
        cleaned = value.replace(" ", "").replace(",", ".")
        return Decimal(cleaned)
    except (InvalidOperation, ValueError):
        return None


def parse_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    for fmt in (
        "%Y-%m-%dT%H:%M:%S.%f",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%dT%H:%M",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d",
    ):
        try:
            return datetime.strptime(value[:26], fmt)
        except ValueError:
            continue
    return None


def parse_date(value: str | None):
    dt = parse_datetime(value)
    return dt.date() if dt else None


def get_customer_info(root: ET.Element) -> dict[str, Any]:
    """Extract customer organization info from notification XML."""
    customer = find_first(root, "customer")
    if customer is None:
        customer = find_first(root, "responsibleOrg")
    if customer is None:
        return {}

    org = find_first(customer, "organization")
    if org is None:
        org = customer
    return {
        "inn": find_text(org, ".//INN") or _find_in_tree(org, "INN"),
        "kpp": find_text(org, ".//KPP") or _find_in_tree(org, "KPP"),
        "ogrn": find_text(org, ".//OGRN") or _find_in_tree(org, "OGRN"),
        "full_name": (
            find_text(org, ".//fullName")
            or find_text(org, ".//organizationName")
            or _find_in_tree(org, "fullName")
            or _find_in_tree(org, "organizationName")
        ),
        "short_name": find_text(org, ".//shortName") or _find_in_tree(org, "shortName"),
        "region_code": _extract_region_code(org),
        "legal_address": (
            find_text(org, ".//postalAddress")
            or find_text(org, ".//factAddress")
            or _find_in_tree(org, "postalAddress")
        ),
        "eis_org_id": find_text(org, ".//regNum") or _find_in_tree(org, "regNum"),
    }


def _find_in_tree(root: ET.Element, tag: str) -> str | None:
    for el in root.iter():
        if strip_ns(el.tag) == tag and el.text:
            return el.text.strip()
    return None


def _extract_region_code(org: ET.Element) -> str | None:
    for tag in ("kladrCode", "region", "regionCode"):
        val = _find_in_tree(org, tag)
        if val and len(val) >= 2:
            return val[:2]
    return None


def detect_document_type(root: ET.Element) -> str:
    root_tag = strip_ns(root.tag)
    if root_tag not in ("export", "fcsExport"):
        return root_tag

    for child in root:
        return strip_ns(child.tag)
    return root_tag
