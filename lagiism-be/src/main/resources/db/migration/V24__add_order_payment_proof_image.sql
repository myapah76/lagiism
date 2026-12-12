ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_proof_image_url TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_proof_public_id VARCHAR(255);
