
CREATE TABLE IF NOT EXISTS property_projection(
 property_id TEXT PRIMARY KEY,
 status TEXT,
 last_event_id TEXT,
 updated_at TIMESTAMP
);
