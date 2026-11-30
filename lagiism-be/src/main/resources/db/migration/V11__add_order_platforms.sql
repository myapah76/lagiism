CREATE TABLE IF NOT EXISTS order_platforms (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO order_platforms (code, name, is_default, active, sort_order)
VALUES
    ('WEBSITE', 'Website', TRUE, TRUE, 1),
    ('INSTAGRAM', 'Instagram', TRUE, TRUE, 2)
ON CONFLICT (code) DO NOTHING;
