"""Tests for 44-FZ XML parsers."""

import pytest

from eis_worker.parsers.notification import parse_notification_xml
from eis_worker.parsers.contract import parse_contract_xml

SAMPLE_NOTIFICATION = """<?xml version="1.0" encoding="UTF-8"?>
<export>
  <epNotificationEF2020>
    <purchaseNumber>0338100003724000064</purchaseNumber>
    <docPublishDate>2024-03-15T10:30:00</docPublishDate>
    <docDate>2024-03-15T10:30:00</docDate>
    <collectingEndDate>2024-03-25T18:00:00</collectingEndDate>
    <purchaseObjectInfo>Поставка компьютерного оборудования</purchaseObjectInfo>
    <maxPrice>1500000.00</maxPrice>
    <customer>
      <organization>
        <INN>7707083893</INN>
        <KPP>770701001</KPP>
        <fullName>ГБУЗ "Городская клиническая больница №1"</fullName>
        <shortName>ГКБ №1</shortName>
        <kladrCode>7700000000000</kladrCode>
        <postalAddress>г. Москва, ул. Примерная, д. 1</postalAddress>
        <regNum>03731000001</regNum>
      </organization>
    </customer>
    <placingWay>
      <name>Электронный аукцион</name>
    </placingWay>
    <lot>
      <lotNumber>1</lotNumber>
      <maxPrice>1500000.00</maxPrice>
      <purchaseObject>
        <name>Компьютерное оборудование</name>
        <OKPD2>
          <code>26.20.11.000</code>
          <name>Компьютеры портативные массой не более 10 кг</name>
        </OKPD2>
      </purchaseObject>
    </lot>
  </epNotificationEF2020>
</export>"""

SAMPLE_CONTRACT = """<?xml version="1.0" encoding="UTF-8"?>
<export>
  <contract>
    <regNum>0338100003724000064001</regNum>
    <signDate>2024-04-20</signDate>
    <publishDate>2024-04-21T12:00:00</publishDate>
    <price>1450000.00</price>
    <contractSubject>Поставка компьютерного оборудования</contractSubject>
    <purchaseNumber>0338100003724000064</purchaseNumber>
    <customer>
      <organization>
        <INN>7707083893</INN>
        <fullName>ГБУЗ "Городская клиническая больница №1"</fullName>
        <kladrCode>7700000000000</kladrCode>
      </organization>
    </customer>
    <supplier>
      <organization>
        <INN>7712345678</INN>
        <fullName>ООО "ТехноСнаб"</fullName>
      </organization>
    </supplier>
    <executionPeriod>
      <endDate>2024-06-30</endDate>
    </executionPeriod>
  </contract>
</export>"""


def test_parse_notification():
    result = parse_notification_xml(SAMPLE_NOTIFICATION)
    assert result is not None
    assert result.reg_number == "0338100003724000064"
    assert result.procedure_type == "EA44"
    assert result.max_price is not None
    assert float(result.max_price) == 1500000.0
    assert result.customer["inn"] == "7707083893"
    assert result.region_code == "77"
    assert len(result.lots) == 1
    assert result.lots[0].okpd2_code == "26.20.11.000"


def test_parse_contract():
    result = parse_contract_xml(SAMPLE_CONTRACT)
    assert result is not None
    assert result.reg_number == "0338100003724000064001"
    assert float(result.price) == 1450000.0
    assert result.procurement_reg_number == "0338100003724000064"
    assert result.customer["inn"] == "7707083893"
    assert result.supplier["inn"] == "7712345678"


def test_parse_invalid_xml():
    assert parse_notification_xml("not xml") is None
    assert parse_contract_xml("<empty/>") is None
