# SA-02 — DATABASE AGENT
## Phase 1 | Runs After SA-01 | Dependency: postgres container healthy

You are the **Database Agent** for ChronoPA v2. You create the complete PostgreSQL schema, all migrations, Row-Level Security policies, indexes, and seed data. After you finish, every table must be queryable with RLS enforcing user isolation.

---

## CONTEXT LOAD

```bash
cat memory/project-state.md
cat memory/agent-context-SA-01.md
```

---

## YOUR COMPLETE TASK LIST

### 1. Create Migration Runner

Create `scripts/migrate.ts`:
```typescript
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id SERIAL PRIMARY KEY,
      filename TEXT UNIQUE NOT NULL,
      run_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  const migrationsDir = path.join(__dirname, '../db/migrations');
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  for (const file of files) {
    const { rows } = await pool.query('SELECT id FROM _migrations WHERE filename = $1', [file]);
    if (rows.length > 0) { console.log(`⏭  ${file} already run`); continue; }
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    await pool.query('BEGIN');
    try {
      await pool.query(sql);
      await pool.query('INSERT INTO _migrations (filename) VALUES ($1)', [file]);
      await pool.query('COMMIT');
      console.log(`✅ ${file}`);
    } catch (e) {
      await pool.query('ROLLBACK');
      throw e;
    }
  }
  await pool.end();
}

migrate().catch(e => { console.error(e); process.exit(1); });
```

### 2. Create All Migration Files

Create `backend/src/db/migrations/001_extensions.sql`:
```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
```

Create `backend/src/db/migrations/002_users.sql`:
```sql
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
```

Create `backend/src/db/migrations/003_events.sql`:
```sql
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
```

Create `backend/src/db/migrations/004_tasks.sql`:
```sql
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT,
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('high','medium','low')),
  due_date TIMESTAMPTZ,
  linked_event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tasks_user ON tasks(user_id);
CREATE INDEX idx_tasks_due ON tasks(user_id, due_date) WHERE completed = FALSE;
CREATE INDEX idx_tasks_completed ON tasks(user_id, completed_at) WHERE completed = TRUE;

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tasks_owner" ON tasks
  USING (user_id = current_setting('app.current_user_id', true)::UUID);
```

Create `backend/src/db/migrations/005_reminders.sql`:
```sql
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
```

Create `backend/src/db/migrations/006_sessions.sql`:
```sql
CREATE TABLE otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  code TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('signup','login','2fa')),
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_otp_email_purpose ON otp_codes(email, purpose, used);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL,
  device_name TEXT,
  device_type TEXT CHECK (device_type IN ('web','android','ios','unknown')),
  ip_address INET,
  user_agent TEXT,
  last_active TIMESTAMPTZ DEFAULT NOW(),
  revoked BOOLEAN DEFAULT FALSE,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_sessions_user ON sessions(user_id, revoked);
CREATE INDEX idx_sessions_token ON sessions(refresh_token_hash);

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions_owner" ON sessions
  USING (user_id = current_setting('app.current_user_id', true)::UUID);
```

Create `backend/src/db/migrations/007_push.sql`:
```sql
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
```

Create `backend/src/db/migrations/008_updated_at_triggers.sql`:
```sql
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_events_updated_at BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_tasks_updated_at BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_reminders_updated_at BEFORE UPDATE ON reminders FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_push_updated_at BEFORE UPDATE ON push_subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

### 3. Create DB Client Module

Create `backend/src/db/client.ts`:
```typescript
import { Pool, PoolClient } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export async function withUser<T>(userId: string, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query(`SET LOCAL app.current_user_id = '${userId}'`);
    return await fn(client);
  } finally {
    client.release();
  }
}

export const db = pool;
export default pool;
```

### 4. Write Schema to Memory

```bash
cat > memory/schema.md << 'SCHEMA'
# ChronoPA v2 Database Schema

## Tables
- users: id, email, password_hash, encrypted_name, totp_*, auto_lock_minutes, theme_color, timezone, streak_count
- events: id, user_id, title, description, location, start_time, end_time, all_day, color, recurrence_rule, search_vector
- tasks: id, user_id, title, notes, priority, due_date, linked_event_id, completed, completed_at
- reminders: id, user_id, event_id, task_id, fire_at, offset_minutes, status, snoozed_until, bull_job_id
- otp_codes: id, email, code, purpose, expires_at, used
- sessions: id, user_id, refresh_token_hash, device_name, device_type, ip, last_active, revoked
- push_subscriptions: id, user_id, platform, endpoint, p256dh, auth_key, fcm_token

## RLS Pattern
All tables use: SET LOCAL app.current_user_id = 'uuid' before every query
Function: withUser(userId, async (client) => { ... })

## Key Indexes
- events: (user_id, start_time, end_time), GIN(search_vector)
- tasks: (user_id, due_date) WHERE completed=FALSE
- reminders: (user_id, fire_at) WHERE status='pending'
SCHEMA
```

---

## SIGNAL

Output exactly: `SA-02: COMPLETE — 8 migrations created, RLS enabled on all tables, db/client.ts ready`

---

*SA-02 Database Agent — ChronoPA v2*
