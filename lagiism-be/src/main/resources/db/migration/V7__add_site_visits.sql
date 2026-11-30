CREATE TABLE IF NOT EXISTS site_visits (
    id BIGSERIAL PRIMARY KEY,
    visitor_id VARCHAR(64) NOT NULL,
    path VARCHAR(255) NOT NULL DEFAULT '/',
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_visits_visit_date ON site_visits (visit_date);
CREATE INDEX IF NOT EXISTS idx_site_visits_visitor_id ON site_visits (visitor_id);
