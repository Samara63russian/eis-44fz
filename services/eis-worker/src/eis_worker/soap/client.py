"""SOAP client for EIS getDocsIP service (44-FZ, individual persons)."""

from __future__ import annotations

import hashlib
import io
import uuid
import zipfile
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from xml.etree import ElementTree as ET

import httpx
import structlog

from eis_worker.config import EisConfig

logger = structlog.get_logger()

SOAP_NS = "http://schemas.xmlsoap.org/soap/envelope/"
WS_NS = "http://zakupki.gov.ru/fz44/get-docs-ip/ws"


@dataclass
class ArchiveResult:
    archive_url: str
    request_id: str


@dataclass
class XmlDocument:
    file_name: str
    content: bytes
    content_hash: str


class EisSoapError(Exception):
    def __init__(self, message: str, raw_response: str | None = None):
        super().__init__(message)
        self.raw_response = raw_response


class EisSoapClient:
    def __init__(self, config: EisConfig | None = None):
        self.config = config or EisConfig()
        if not self.config.token:
            logger.warning("eis_token_missing", hint="Set EIS_TOKEN env variable")

    def _build_envelope(self, body_xml: str, token: str | None = None) -> str:
        token = token or self.config.token
        return f"""<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="{SOAP_NS}" xmlns:ws="{WS_NS}">
  <soapenv:Header>
    <individualPerson_token>{token}</individualPerson_token>
  </soapenv:Header>
  <soapenv:Body>
    {body_xml}
  </soapenv:Body>
</soapenv:Envelope>"""

    def _request_index(self) -> str:
        now = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
        req_id = str(uuid.uuid4())
        return f"""<index>
      <id>{req_id}</id>
      <createDateTime>{now}</createDateTime>
      <mode>{self.config.mode}</mode>
    </index>"""

    def _post_soap(self, body_xml: str) -> ET.Element:
        envelope = self._build_envelope(body_xml)
        headers = {"Content-Type": "text/xml; charset=utf-8"}

        with httpx.Client(timeout=self.config.request_timeout, verify=True) as client:
            response = client.post(self.config.soap_url, content=envelope, headers=headers)

        if response.status_code != 200:
            raise EisSoapError(
                f"SOAP request failed with HTTP {response.status_code}",
                raw_response=response.text,
            )

        try:
            root = ET.fromstring(response.content)
        except ET.ParseError as e:
            raise EisSoapError(f"Failed to parse SOAP response: {e}", raw_response=response.text)

        fault = root.find(f".//{{{SOAP_NS}}}Fault")
        if fault is not None:
            fault_string = fault.findtext("faultstring") or "Unknown SOAP fault"
            raise EisSoapError(f"SOAP fault: {fault_string}", raw_response=response.text)

        return root

    def _extract_archive_url(self, root: ET.Element, response_tag: str) -> ArchiveResult:
        body = root.find(f".//{{{SOAP_NS}}}Body")
        if body is None:
            raise EisSoapError("No SOAP Body in response")

        for child in body:
            tag = child.tag.split("}")[-1] if "}" in child.tag else child.tag
            if tag == response_tag or tag.endswith("Response"):
                data_info = child.find(".//dataInfo")
                if data_info is not None:
                    archive_url = data_info.findtext("archiveUrl")
                    if archive_url:
                        request_id = data_info.findtext("id") or str(uuid.uuid4())
                        return ArchiveResult(archive_url=archive_url, request_id=request_id)

                    error_info = data_info.find("errorInfo")
                    if error_info is not None:
                        code = error_info.findtext("code") or "UNKNOWN"
                        message = error_info.findtext("message") or "Unknown error"
                        raise EisSoapError(f"EIS error [{code}]: {message}")

        raise EisSoapError("No archiveUrl in SOAP response")

    def get_docs_by_org_region(
        self,
        region_code: str,
        document_type: str,
        exact_date: str,
        subsystem_type: str = "PRIZ",
    ) -> ArchiveResult:
        """Request archive of documents by region and date (44-FZ)."""
        body = f"""<ws:getDocsByOrgRegionRequest>
      {self._request_index()}
      <selectionParams>
        <orgRegion>{region_code}</orgRegion>
        <subsystemType>{subsystem_type}</subsystemType>
        <documentType44>{document_type}</documentType44>
        <periodInfo>
          <exactDate>{exact_date}</exactDate>
        </periodInfo>
      </selectionParams>
    </ws:getDocsByOrgRegionRequest>"""

        logger.info(
            "soap_request",
            method="getDocsByOrgRegion",
            region=region_code,
            document_type=document_type,
            date=exact_date,
        )
        root = self._post_soap(body)
        return self._extract_archive_url(root, "getDocsByOrgRegionResponse")

    def get_docs_by_reestr_number(
        self,
        reestr_number: str,
        subsystem_type: str = "PRIZ",
    ) -> ArchiveResult:
        """Request archive of documents by registry number."""
        body = f"""<ws:getDocsByReestrNumberRequest>
      {self._request_index()}
      <selectionParams>
        <subsystemType>{subsystem_type}</subsystemType>
        <reestrNumber>{reestr_number}</reestrNumber>
      </selectionParams>
    </ws:getDocsByReestrNumberRequest>"""

        logger.info("soap_request", method="getDocsByReestrNumber", reestr_number=reestr_number)
        root = self._post_soap(body)
        return self._extract_archive_url(root, "getDocsByReestrNumberResponse")

    def get_nsi(self, nsi_code: str, nsi_kind: str = "all") -> ArchiveResult:
        """Request NSI reference data archive."""
        body = f"""<ws:getNsiRequest>
      {self._request_index()}
      <selectionParams>
        <nsiCode44>{nsi_code}</nsiCode44>
        <nsiKind>{nsi_kind}</nsiKind>
      </selectionParams>
    </ws:getNsiRequest>"""

        logger.info("soap_request", method="getNsi", nsi_code=nsi_code)
        root = self._post_soap(body)
        return self._extract_archive_url(root, "getNsiResponse")

    def download_archive(self, archive_url: str) -> list[XmlDocument]:
        """Download and extract XML documents from archive URL."""
        headers = {"individualPerson_token": self.config.token}

        with httpx.Client(timeout=self.config.archive_timeout, verify=True) as client:
            response = client.get(archive_url, headers=headers)

        if response.status_code != 200:
            raise EisSoapError(f"Archive download failed with HTTP {response.status_code}")

        documents: list[XmlDocument] = []
        content = response.content

        if content[:2] == b"PK":
            with zipfile.ZipFile(io.BytesIO(content)) as zf:
                for name in zf.namelist():
                    if name.lower().endswith(".xml"):
                        data = zf.read(name)
                        documents.append(
                            XmlDocument(
                                file_name=name,
                                content=data,
                                content_hash=hashlib.sha256(data).hexdigest(),
                            )
                        )
        elif content.strip().startswith(b"<?xml") or content.strip().startswith(b"<"):
            documents.append(
                XmlDocument(
                    file_name="single.xml",
                    content=content,
                    content_hash=hashlib.sha256(content).hexdigest(),
                )
            )

        logger.info("archive_downloaded", url=archive_url, documents=len(documents))
        return documents

    def fetch_by_region(
        self,
        region_code: str,
        document_type: str,
        exact_date: str,
    ) -> list[XmlDocument]:
        """Full pipeline: request archive + download + extract."""
        result = self.get_docs_by_org_region(region_code, document_type, exact_date)
        return self.download_archive(result.archive_url)

    def fetch_by_reestr_number(self, reestr_number: str) -> list[XmlDocument]:
        """Full pipeline for single procurement by registry number."""
        result = self.get_docs_by_reestr_number(reestr_number)
        return self.download_archive(result.archive_url)
