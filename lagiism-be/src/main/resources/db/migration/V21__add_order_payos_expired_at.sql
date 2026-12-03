-- =============================================================================
-- V21: Persist PayOS QR expiration timestamp (10-minute window) on orders
-- so the checkout countdown timer stays synchronized with PayOS.
-- =============================================================================

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payos_expired_at TIMESTAMP WITH TIME ZONE;
