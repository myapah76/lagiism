CREATE TABLE IF NOT EXISTS cloudinary_configs (
    id BIGSERIAL PRIMARY KEY,
    cloud_name VARCHAR(150) NOT NULL,
    api_key VARCHAR(150) NOT NULL,
    api_secret_encrypted TEXT NOT NULL,
    folder_prefix VARCHAR(100) NOT NULL DEFAULT 'lagiism',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
