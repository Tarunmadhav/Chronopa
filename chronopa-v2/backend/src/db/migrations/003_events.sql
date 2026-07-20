CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  all_day BOOLEAN DEFAULT FALSE,
  color TEXT DEFAULT 'indigo' CHECK (color IN ('indigo','emerald','rose','amber','sky','violet','orange','slate')),
  recurrence_rule JSONB,
  recurrence_parent_id UUID REFERENCES events(id),
  search_vector TSVECTOR,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_events_user_time ON events(user_id, start_time, end_time);
CREATE INDEX idx_events_search ON events USING GIN(search_vector);
CREATE INDEX idx_events_recurrence ON events(recurrence_parent_id) WHERE recurrence_parent_id IS NOT NULL;

CREATE OR REPLACE FUNCTION events_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('english', coalesce(NEW.title,'') || ' ' || coalesce(NEW.description,'') || ' ' || coalesce(NEW.location,''));
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER events_search_update
  BEFORE INSERT OR UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION events_search_vector_update();

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events_owner" ON events
  USING (user_id = current_setting('app.current_user_id', true)::UUID);