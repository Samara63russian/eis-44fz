-- Users, platform integrations, per-user search profiles

CREATE TABLE users (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE platform_accounts (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform        VARCHAR(20) NOT NULL CHECK (platform IN ('telegram', 'vkteams', 'web')),
    external_id     VARCHAR(100) NOT NULL,
    display_name    TEXT,
    username        VARCHAR(100),
    metadata        JSONB DEFAULT '{}',
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(platform, external_id)
);

CREATE INDEX idx_platform_accounts_user ON platform_accounts(user_id);
CREATE INDEX idx_platform_accounts_external ON platform_accounts(platform, external_id);

CREATE TABLE user_search_profiles (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name                VARCHAR(100) NOT NULL DEFAULT 'Мой профиль',
    include_keywords    TEXT[] DEFAULT '{}',
    exclude_keywords    TEXT[] DEFAULT '{}',
    region_codes        TEXT[] DEFAULT '{}',
    okpd2_codes         TEXT[] DEFAULT '{}',
    min_price           NUMERIC(18, 2),
    max_price           NUMERIC(18, 2),
    procedure_types     TEXT[] DEFAULT '{}',
    is_active           BOOLEAN DEFAULT TRUE,
    notify_telegram     BOOLEAN DEFAULT TRUE,
    notify_vkteams      BOOLEAN DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_profiles_user ON user_search_profiles(user_id);
CREATE INDEX idx_user_profiles_active ON user_search_profiles(is_active) WHERE is_active = TRUE;

CREATE TABLE user_notifications (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    profile_id      UUID REFERENCES user_search_profiles(id) ON DELETE SET NULL,
    procurement_id  UUID NOT NULL REFERENCES procurements(id) ON DELETE CASCADE,
    platform        VARCHAR(20) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending',
    sent_at         TIMESTAMPTZ,
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, profile_id, procurement_id, platform)
);

CREATE INDEX idx_notifications_user ON user_notifications(user_id);
CREATE INDEX idx_notifications_pending ON user_notifications(status) WHERE status = 'pending';
CREATE INDEX idx_notifications_procurement ON user_notifications(procurement_id);

-- Drop legacy global search_profiles if exists from v1
DROP TABLE IF EXISTS search_profiles;
