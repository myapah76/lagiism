-- =============================================================================
-- V20: Persist PayOS beneficiary account name, account number, and bank BIN
-- returned by PayOS /v2/payment-requests so checkout displays the real recipient.
-- =============================================================================

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payos_account_name VARCHAR(160);

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payos_account_number VARCHAR(60);

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payos_bank_bin VARCHAR(20);
