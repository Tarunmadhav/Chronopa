CREATE TABLE reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  fire_at TIMESTAMPTZ NOT NULL,
  offset_minutes INT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','fired','snoozed','done','skipped')),
  snoozed_until TIMESTAMPTZ,
  checkin_response TEXT,
  natural_language_input TEXT,
  retry_count INT DEFAULT 0,
  bull_job_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reminders_user_fire ON reminders(user_id, fire_at) WHERE status = 'pending';
CREATE INDEX idx_reminders_event ON reminders(event_id);
CREATE INDEX idx_reminders_status ON reminders(status, fire_at);

ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reminders_owner" ON reminders
  USING (user_id = current_setting('app.current_user_id', true)::UUID);