-- =============================================================================
-- V19: Drops / Collections & New Arrivals Management
-- Allows Admin to create Drops/Collections and choose which ones appear under
-- NEW ARRIVALS in the storefront header.
-- =============================================================================

CREATE TABLE IF NOT EXISTS drops (
    id              BIGSERIAL PRIMARY KEY,
    code            VARCHAR(60) NOT NULL UNIQUE,
    name            VARCHAR(160) NOT NULL,
    subtitle        VARCHAR(200),
    description     TEXT,
    is_new_arrival  BOOLEAN NOT NULL DEFAULT FALSE,
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_drops_new_arrival
    ON drops (is_new_arrival, active, sort_order);

ALTER TABLE products
    ADD COLUMN IF NOT EXISTS drop_code VARCHAR(60);

CREATE INDEX IF NOT EXISTS idx_products_drop_code
    ON products (drop_code);

INSERT INTO drops (code, name, subtitle, description, is_new_arrival, active, sort_order)
SELECT 'drop-01', 'DROP 01', 'NEW COLLECTION', 'Debut La Gi coastal heavyweight tees and hand-distressed raw denim.', TRUE, TRUE, 1
WHERE NOT EXISTS (SELECT 1 FROM drops WHERE code = 'drop-01');

UPDATE products
SET drop_code = 'drop-01'
WHERE drop_code IS NULL;
