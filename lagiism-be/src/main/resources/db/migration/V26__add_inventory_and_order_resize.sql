-- V26: Per-size inventory tracking & order resize metadata

CREATE TABLE IF NOT EXISTS product_size_inventory (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    size VARCHAR(16) NOT NULL,
    stock_quantity INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_product_size_inventory UNIQUE (product_id, size)
);

CREATE INDEX IF NOT EXISTS idx_product_size_inventory_product ON product_size_inventory (product_id);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS resized BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS resized_at TIMESTAMP;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS resize_note TEXT;

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS original_size VARCHAR(16);
