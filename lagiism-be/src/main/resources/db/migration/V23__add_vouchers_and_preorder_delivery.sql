-- =============================================================================
-- V23: Voucher Management, Product Pre-Order Type & Delivery Time Estimation
-- =============================================================================

CREATE TABLE IF NOT EXISTS vouchers (
    id                      BIGSERIAL PRIMARY KEY,
    code                    VARCHAR(40) NOT NULL UNIQUE,
    title                   VARCHAR(160) NOT NULL,
    description             TEXT,
    discount_type           VARCHAR(20) NOT NULL DEFAULT 'FIXED',
    discount_value          BIGINT NOT NULL DEFAULT 0,
    max_discount_vnd        BIGINT,
    min_order_vnd           BIGINT NOT NULL DEFAULT 0,
    required_categories_csv VARCHAR(160),
    is_public               BOOLEAN NOT NULL DEFAULT TRUE,
    active                  BOOLEAN NOT NULL DEFAULT TRUE,
    usage_limit             INT,
    used_count              INT NOT NULL DEFAULT 0,
    starts_at               TIMESTAMP WITH TIME ZONE,
    expires_at              TIMESTAMP WITH TIME ZONE,
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vouchers_public_active
    ON vouchers (is_public, active);

-- Seed default public combo voucher: Buy at least 1 TOP + 1 BOTTOM -> 100.000 VND off
INSERT INTO vouchers (
    code, title, description, discount_type, discount_value,
    min_order_vnd, required_categories_csv, is_public, active
)
SELECT
    'COMBO100K',
    'Combo 1 TOP + 1 BOTTOM — Giảm 100.000₫',
    'Mua ít nhất 1 sản phẩm TOP và 1 sản phẩm BOTTOM để được giảm ngay 100.000₫.',
    'FIXED',
    100000,
    0,
    'TOP,BOTTOM',
    TRUE,
    TRUE
WHERE NOT EXISTS (SELECT 1 FROM vouchers WHERE code = 'COMBO100K');

-- Product Pre-Order fields
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS pre_order BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE products
    ADD COLUMN IF NOT EXISTS pre_order_days INT;

-- Order voucher discount & delivery time fields
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS voucher_code VARCHAR(40);

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS discount_vnd BIGINT NOT NULL DEFAULT 0;

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS has_pre_order BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS estimated_delivery_text VARCHAR(200);

-- Seed default delivery time settings in site_settings
INSERT INTO site_settings (setting_key, setting_value)
SELECT 'delivery_standard_min_days', '2'
WHERE NOT EXISTS (SELECT 1 FROM site_settings WHERE setting_key = 'delivery_standard_min_days');

INSERT INTO site_settings (setting_key, setting_value)
SELECT 'delivery_standard_max_days', '4'
WHERE NOT EXISTS (SELECT 1 FROM site_settings WHERE setting_key = 'delivery_standard_max_days');

INSERT INTO site_settings (setting_key, setting_value)
SELECT 'delivery_preorder_extra_days', '7'
WHERE NOT EXISTS (SELECT 1 FROM site_settings WHERE setting_key = 'delivery_preorder_extra_days');
