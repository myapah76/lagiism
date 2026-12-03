CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_verified_addresses_search_trgm
    ON verified_addresses USING gin (normalized_search gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_wards_full_name_en_trgm
    ON wards USING gin (LOWER(full_name_en) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_provinces_full_name_en_trgm
    ON provinces USING gin (LOWER(full_name_en) gin_trgm_ops);
