-- EIS 44-FZ procurement data warehouse schema

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Reference: Russian regions (KLADR codes)
CREATE TABLE regions (
    code        VARCHAR(2) PRIMARY KEY,
    name        TEXT NOT NULL,
    federal_district TEXT
);

-- Reference: OKPD2 codes
CREATE TABLE okpd2_codes (
    code        VARCHAR(20) PRIMARY KEY,
    name        TEXT NOT NULL,
    parent_code VARCHAR(20) REFERENCES okpd2_codes(code)
);

-- Organizations (customers / suppliers)
CREATE TABLE organizations (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    inn             VARCHAR(12) UNIQUE,
    kpp             VARCHAR(9),
    ogrn            VARCHAR(15),
    full_name       TEXT NOT NULL,
    short_name      TEXT,
    region_code     VARCHAR(2) REFERENCES regions(code),
    eis_org_id      VARCHAR(20),
    eis_org_code    VARCHAR(20),
    legal_address   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_organizations_inn ON organizations(inn);
CREATE INDEX idx_organizations_eis_org_id ON organizations(eis_org_id);
CREATE INDEX idx_organizations_name_trgm ON organizations USING gin(full_name gin_trgm_ops);

-- Procurement notices (44-FZ)
CREATE TABLE procurements (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reg_number          VARCHAR(30) NOT NULL UNIQUE,
    document_type       VARCHAR(50) NOT NULL,
    procedure_type      VARCHAR(50),
    status              VARCHAR(50),
    publish_date        TIMESTAMPTZ,
    update_date         TIMESTAMPTZ,
    end_date            TIMESTAMPTZ,
    name                TEXT NOT NULL,
    max_price           NUMERIC(18, 2),
    currency            VARCHAR(3) DEFAULT 'RUB',
    customer_id         UUID REFERENCES organizations(id),
    region_code         VARCHAR(2) REFERENCES regions(code),
    placing_way         VARCHAR(100),
    is_emergency        BOOLEAN DEFAULT FALSE,
    href                TEXT,
    search_vector       TSVECTOR,
    raw_xml             TEXT,
    synced_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_procurements_reg_number ON procurements(reg_number);
CREATE INDEX idx_procurements_publish_date ON procurements(publish_date DESC);
CREATE INDEX idx_procurements_region ON procurements(region_code);
CREATE INDEX idx_procurements_customer ON procurements(customer_id);
CREATE INDEX idx_procurements_status ON procurements(status);
CREATE INDEX idx_procurements_max_price ON procurements(max_price);
CREATE INDEX idx_procurements_search ON procurements USING gin(search_vector);
CREATE INDEX idx_procurements_name_trgm ON procurements USING gin(name gin_trgm_ops);
CREATE INDEX idx_procurements_document_type ON procurements(document_type);

-- Lots within procurements
CREATE TABLE procurement_lots (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    procurement_id  UUID NOT NULL REFERENCES procurements(id) ON DELETE CASCADE,
    lot_number      INTEGER NOT NULL,
    name            TEXT,
    max_price       NUMERIC(18, 2),
    currency        VARCHAR(3) DEFAULT 'RUB',
    okpd2_code      VARCHAR(20) REFERENCES okpd2_codes(code),
    okpd2_name      TEXT,
    UNIQUE(procurement_id, lot_number)
);

CREATE INDEX idx_lots_procurement ON procurement_lots(procurement_id);
CREATE INDEX idx_lots_okpd2 ON procurement_lots(okpd2_code);

-- Contracts (44-FZ RPEC subsystem)
CREATE TABLE contracts (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reg_number          VARCHAR(30) NOT NULL UNIQUE,
    procurement_id      UUID REFERENCES procurements(id),
    sign_date           DATE,
    publish_date        TIMESTAMPTZ,
    price               NUMERIC(18, 2),
    currency            VARCHAR(3) DEFAULT 'RUB',
    status              VARCHAR(50),
    customer_id         UUID REFERENCES organizations(id),
    supplier_id         UUID REFERENCES organizations(id),
    subject             TEXT,
    execution_end_date  DATE,
    region_code         VARCHAR(2) REFERENCES regions(code),
    raw_xml             TEXT,
    synced_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contracts_reg_number ON contracts(reg_number);
CREATE INDEX idx_contracts_procurement ON contracts(procurement_id);
CREATE INDEX idx_contracts_customer ON contracts(customer_id);
CREATE INDEX idx_contracts_sign_date ON contracts(sign_date DESC);

-- Sync job tracking
CREATE TABLE sync_jobs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_type        VARCHAR(50) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending',
    region_code     VARCHAR(2),
    target_date     DATE,
    document_type   VARCHAR(50),
    params          JSONB DEFAULT '{}',
    records_found   INTEGER DEFAULT 0,
    records_saved   INTEGER DEFAULT 0,
    error_message   TEXT,
    started_at      TIMESTAMPTZ,
    finished_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sync_jobs_status ON sync_jobs(status);
CREATE INDEX idx_sync_jobs_created ON sync_jobs(created_at DESC);

-- Raw document archive log (audit trail)
CREATE TABLE raw_documents (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sync_job_id     UUID REFERENCES sync_jobs(id),
    file_name       TEXT NOT NULL,
    document_type   VARCHAR(50),
    reg_number      VARCHAR(30),
    content_hash    VARCHAR(64) NOT NULL,
    parsed          BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(content_hash)
);

CREATE INDEX idx_raw_documents_reg_number ON raw_documents(reg_number);

-- Search keywords profile (user-defined filters)
CREATE TABLE search_profiles (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(100) NOT NULL,
    include_keywords TEXT[] DEFAULT '{}',
    exclude_keywords TEXT[] DEFAULT '{}',
    okpd2_codes     TEXT[] DEFAULT '{}',
    region_codes    TEXT[] DEFAULT '{}',
    min_price       NUMERIC(18, 2),
    max_price       NUMERIC(18, 2),
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger: update search_vector on procurements
CREATE OR REPLACE FUNCTION procurements_search_vector_update() RETURNS trigger AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('russian', COALESCE(NEW.name, '')), 'A') ||
        setweight(to_tsvector('russian', COALESCE(NEW.reg_number, '')), 'B') ||
        setweight(to_tsvector('russian', COALESCE(NEW.placing_way, '')), 'C');
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_procurements_search_vector
    BEFORE INSERT OR UPDATE OF name, reg_number, placing_way ON procurements
    FOR EACH ROW EXECUTE FUNCTION procurements_search_vector_update();

-- Seed: Russian federal subjects
INSERT INTO regions (code, name, federal_district) VALUES
('01', 'Республика Адыгея', 'Южный'),
('02', 'Республика Башкортостан', 'Приволжский'),
('03', 'Республика Бурятия', 'Дальневосточный'),
('04', 'Республика Алтай', 'Сибирский'),
('05', 'Республика Дагестан', 'Северо-Кавказский'),
('06', 'Республика Ингушетия', 'Северо-Кавказский'),
('07', 'Кабардино-Балкарская Республика', 'Северо-Кавказский'),
('08', 'Республика Калмыкия', 'Южный'),
('09', 'Карачаево-Черкесская Республика', 'Северо-Кавказский'),
('10', 'Республика Карелия', 'Северо-Западный'),
('11', 'Республика Коми', 'Северо-Западный'),
('12', 'Республика Марий Эл', 'Приволжский'),
('13', 'Республика Мордовия', 'Приволжский'),
('14', 'Республика Саха (Якутия)', 'Дальневосточный'),
('15', 'Республика Северная Осетия — Алания', 'Северо-Кавказский'),
('16', 'Республика Татарстан', 'Приволжский'),
('17', 'Республика Тыва', 'Сибирский'),
('18', 'Удмуртская Республика', 'Приволжский'),
('19', 'Республика Хакасия', 'Сибирский'),
('20', 'Чеченская Республика', 'Северо-Кавказский'),
('21', 'Чувашская Республика', 'Приволжский'),
('22', 'Алтайский край', 'Сибирский'),
('23', 'Краснодарский край', 'Южный'),
('24', 'Красноярский край', 'Сибирский'),
('25', 'Приморский край', 'Дальневосточный'),
('26', 'Ставропольский край', 'Северо-Кавказский'),
('27', 'Хабаровский край', 'Дальневосточный'),
('28', 'Амурская область', 'Дальневосточный'),
('29', 'Архангельская область', 'Северо-Западный'),
('30', 'Астаханская область', 'Южный'),
('31', 'Белгородская область', 'Центральный'),
('32', 'Брянская область', 'Центральный'),
('33', 'Владимирская область', 'Центральный'),
('34', 'Волгоградская область', 'Южный'),
('35', 'Вологодская область', 'Северо-Западный'),
('36', 'Воронежская область', 'Центральный'),
('37', 'Ивановская область', 'Центральный'),
('38', 'Иркутская область', 'Сибирский'),
('39', 'Калининградская область', 'Северо-Западный'),
('40', 'Калужская область', 'Центральный'),
('41', 'Камчатский край', 'Дальневосточный'),
('42', 'Кемеровская область', 'Сибирский'),
('43', 'Кировская область', 'Приволжский'),
('44', 'Костромская область', 'Центральный'),
('45', 'Курганская область', 'Уральский'),
('46', 'Курская область', 'Центральный'),
('47', 'Ленинградская область', 'Северо-Западный'),
('48', 'Липецкая область', 'Центральный'),
('49', 'Магаданская область', 'Дальневосточный'),
('50', 'Московская область', 'Центральный'),
('51', 'Мурманская область', 'Северо-Западный'),
('52', 'Нижегородская область', 'Приволжский'),
('53', 'Новгородская область', 'Северо-Западный'),
('54', 'Новосибирская область', 'Сибирский'),
('55', 'Омская область', 'Сибирский'),
('56', 'Оренбургская область', 'Приволжский'),
('57', 'Орловская область', 'Центральный'),
('58', 'Пензенская область', 'Приволжский'),
('59', 'Пермский край', 'Приволжский'),
('60', 'Псковская область', 'Северо-Западный'),
('61', 'Ростовская область', 'Южный'),
('62', 'Рязанская область', 'Центральный'),
('63', 'Самарская область', 'Приволжский'),
('64', 'Саратовская область', 'Приволжский'),
('65', 'Сахалинская область', 'Дальневосточный'),
('66', 'Свердловская область', 'Уральский'),
('67', 'Смоленская область', 'Центральный'),
('68', 'Тамбовская область', 'Центральный'),
('69', 'Тверская область', 'Центральный'),
('70', 'Томская область', 'Сибирский'),
('71', 'Тульская область', 'Центральный'),
('72', 'Тюменская область', 'Уральский'),
('73', 'Ульяновская область', 'Приволжский'),
('74', 'Челябинская область', 'Уральский'),
('75', 'Забайкальский край', 'Дальневосточный'),
('76', 'Ярославская область', 'Центральный'),
('77', 'г. Москва', 'Центральный'),
('78', 'г. Санкт-Петербург', 'Северо-Западный'),
('79', 'Еврейская автономная область', 'Дальневосточный'),
('83', 'Ненецкий автономный округ', 'Северо-Западный'),
('86', 'Ханты-Мансийский АО — Югра', 'Уральский'),
('87', 'Чукотский автономный округ', 'Дальневосточный'),
('89', 'Ямало-Ненецкий автономный округ', 'Уральский'),
('91', 'Республика Крым', 'Южный'),
('92', 'г. Севастополь', 'Южный'),
('99', 'Иные территории', NULL);
