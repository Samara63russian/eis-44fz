"""Tests for profile matching logic."""

from eis_worker.notifications.dispatcher import NotificationDispatcher


class FakeProfile:
    def __init__(self, **kwargs):
        self.region_codes = kwargs.get("region_codes", [])
        self.include_keywords = kwargs.get("include_keywords", [])
        self.exclude_keywords = kwargs.get("exclude_keywords", [])
        self.okpd2_codes = kwargs.get("okpd2_codes", [])
        self.procedure_types = kwargs.get("procedure_types", [])
        self.min_price = kwargs.get("min_price")
        self.max_price = kwargs.get("max_price")


class FakeProcurement:
    def __init__(self, **kwargs):
        self.region_code = kwargs.get("region_code")
        self.max_price = kwargs.get("max_price")
        self.procedure_type = kwargs.get("procedure_type")
        self.name = kwargs.get("name", "")


def test_match_by_keyword():
    d = NotificationDispatcher.__new__(NotificationDispatcher)
    profile = FakeProfile(include_keywords=["строительство"])
    proc = FakeProcurement(name="Ремонт здания строительство фасада")
    assert d._matches(proc, proc.name.lower(), [], profile)


def test_no_match_exclude_keyword():
    d = NotificationDispatcher.__new__(NotificationDispatcher)
    profile = FakeProfile(include_keywords=["IT"], exclude_keywords=["картридж"])
    proc = FakeProcurement(name="Поставка картриджей для IT")
    assert not d._matches(proc, proc.name.lower(), [], profile)


def test_match_by_region():
    d = NotificationDispatcher.__new__(NotificationDispatcher)
    profile = FakeProfile(region_codes=["77"])
    proc = FakeProcurement(region_code="77", name="Закупка")
    assert d._matches(proc, proc.name.lower(), [], profile)


def test_match_by_okpd2():
    d = NotificationDispatcher.__new__(NotificationDispatcher)
    profile = FakeProfile(okpd2_codes=["62"])
    proc = FakeProcurement(name="Закупка ПО")
    assert d._matches(proc, proc.name.lower(), ["62.01.11"], profile)


def test_empty_profile_no_match():
    d = NotificationDispatcher.__new__(NotificationDispatcher)
    profile = FakeProfile()
    proc = FakeProcurement(name="Anything", region_code="77")
    assert not d._matches(proc, proc.name.lower(), [], profile)
