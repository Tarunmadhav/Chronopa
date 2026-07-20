CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  encrypted_name TEXT,
  email_verified BOOLEAN DEFAULT FALSE,
  totp_secret TEXT,
  totp_enabled BOOLEAN DEFAULT FALSE,
  otp_email_enabled BOOLEAN DEFAULT TRUE,
  auto_lock_minutes INT DEFAULT 15 CHECK (auto_lock_minutes > 0),
  theme_color TEXT DEFAULT 'indigo',
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  timezone TEXT DEFAULT 'UTC',
  streak_count INT DEFAULT 0,
  last_streak_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_self_only" ON users
  USING (id = current_setting('app.current_user_id', true)::UUID);