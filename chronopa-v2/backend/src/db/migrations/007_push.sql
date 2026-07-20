CREATE TABLE push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('web','android')),
  endpoint TEXT,
  p256dh TEXT,
  auth_key TEXT,
  fcm_token TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_push_user ON push_subscriptions(user_id, is_active);
CREATE UNIQUE INDEX idx_push_fcm ON push_subscriptions(fcm_token) WHERE fcm_token IS NOT NULL;

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "push_owner" ON push_subscriptions
  USING (user_id = current_setting('app.current_user_id', true)::UUID);