# ChronoPA v2 — Full Technical Blueprint
### Self-Hosted AI-Powered Personal Assistant App (Web + Android)

---

## 0. Executive Summary

ChronoPA v2 is a fully self-hosted, end-to-end encrypted personal assistant app with a web interface and native Android app. It combines a Google Calendar-style event system, a smart task manager, PA-grade reminder follow-up (with voice I/O and natural language rescheduling), real-time cross-device sync, and TOTP/biometric security — all running on free-tier or near-zero-cost self-hosted infrastructure.

---

## 1. Technology Stack

### 1.1 Backend

| Layer | Technology | Why |
|---|---|---|
| Runtime | **Node.js 20 LTS** | Async event loop suits real-time sync |
| Framework | **Fastify** | Faster than Express; JSON schema built-in |
| Database | **PostgreSQL 16** (via Supabase or self-hosted) | Row-Level Security, JSONB, full-text search |
| Auth | **Supabase Auth** (self-hosted) OR custom JWT + TOTP | OTP email, TOTP 2FA, session management |
| Real-time | **Supabase Realtime** OR **Socket.io** | WebSocket-based live sync |
| Job Queue | **BullMQ** (Redis-backed) | Reminder scheduling, re-notification cycles |
| Push (Android) | **Firebase Cloud Messaging (FCM)** — free tier | Native push delivery |
| Web Push | **Web Push Protocol** (VAPID keys via `web-push` npm) | Browser notifications |
| NLP / PA | **Claude claude-sonnet-4-6 API** (Anthropic) | Natural language reminder parsing, PA responses |
| TTS | **Web Speech API** (browser) + **Android TTS** | "Read my day" + check-in voice |
| Encryption | **AES-256-GCM** via Node `crypto` module | Data at rest per user |
| Storage | **MinIO** (self-hosted S3) or local disk | Attachments |

### 1.2 Web Frontend

| Layer | Technology |
|---|---|
| Framework | **React 18 + Vite** |
| Styling | **Tailwind CSS v3** + CSS Variables for theme tokens |
| Calendar | **@fullcalendar/react** (open source) |
| State | **Zustand** (lightweight, no boilerplate) |
| Real-time | **Supabase Realtime client** or Socket.io-client |
| PWA | Service Worker (Workbox) for offline queue |
| Notifications | Web Notification API + Service Worker push |
| Fonts | **Inter** (self-hosted via `fontsource`) |

### 1.3 Android App

| Layer | Technology |
|---|---|
| Language | **Kotlin** |
| UI | **Jetpack Compose** (Material You) |
| Architecture | **MVVM + Hilt DI + Room** (offline cache) |
| Calendar | Custom Compose calendar component |
| Sync | **WorkManager** + Retrofit for REST sync |
| Push | **FCM** (Firebase Cloud Messaging) |
| Biometric | **BiometricPrompt API** |
| Security | **FLAG_SECURE** on sensitive screens, **EncryptedSharedPreferences** |
| TTS | **Android TextToSpeech** API |
| NLP input | **SpeechRecognizer** API |

### 1.4 Self-Hosting Infrastructure (Free/Near-Zero)

| Service | Free Option |
|---|---|
| VPS | **Oracle Cloud Free Tier** (4 OCPUs, 24GB RAM — permanently free) |
| Database | **Supabase self-hosted** on the VPS OR PostgreSQL in Docker |
| Redis | **Redis 7 in Docker** (BullMQ + Realtime pub/sub) |
| Reverse Proxy | **Caddy** (automatic TLS via Let's Encrypt — free) |
| Container Orchestration | **Docker Compose** |
| CI/CD | **GitHub Actions** (free for public/private repos) |
| Android Build | **GitHub Actions** + self-signed APK or Play Store |
| FCM | Firebase free tier (no charge for messaging) |
| Domain | **Freenom** (.tk) or cheap (~$1/yr) domain for TLS |
| Monitoring | **Uptime Kuma** (self-hosted, free) |

---

## 2. Database Schema (PostgreSQL)

```sql
-- Row-Level Security enabled on all tables

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  encrypted_name TEXT,               -- AES-256 encrypted
  totp_secret TEXT,                  -- encrypted, nullable
  totp_enabled BOOLEAN DEFAULT FALSE,
  otp_email_enabled BOOLEAN DEFAULT TRUE,
  auto_lock_minutes INT DEFAULT 15,
  theme_color TEXT DEFAULT 'indigo',
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  all_day BOOLEAN DEFAULT FALSE,
  color TEXT DEFAULT 'indigo',
  recurrence_rule JSONB,             -- {type: 'weekly', interval: 1, days: ['Mon']}
  recurrence_parent_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT,
  priority TEXT CHECK (priority IN ('high','medium','low')) DEFAULT 'medium',
  due_date TIMESTAMPTZ,
  linked_event_id UUID REFERENCES events(id),
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  streak_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  fire_at TIMESTAMPTZ NOT NULL,
  offset_minutes INT,                -- 5, 15, 30, 60, custom
  status TEXT DEFAULT 'pending'      -- pending | fired | snoozed | done | skipped
                CHECK (status IN ('pending','fired','snoozed','done','skipped')),
  snoozed_until TIMESTAMPTZ,
  checkin_response TEXT,             -- done | snooze | skip
  natural_language_input TEXT,       -- what user said "in 30 mins"
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  device_name TEXT,
  ip_address TEXT,
  last_active TIMESTAMPTZ DEFAULT NOW(),
  revoked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT CHECK (platform IN ('web','android')),
  endpoint TEXT NOT NULL,
  keys JSONB,                        -- {p256dh, auth} for web push
  fcm_token TEXT,                    -- for Android
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Row-Level Security policies
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users own events" ON events
  USING (user_id = auth.uid());

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users own tasks" ON tasks
  USING (user_id = auth.uid());

ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users own reminders" ON reminders
  USING (user_id = auth.uid());
```

---

## 3. API Design (REST + WebSocket)

### Base URL: `https://chronopa.yourdomain.com/api/v1`

#### Auth Endpoints
```
POST   /auth/signup             Email + password, triggers OTP email
POST   /auth/verify-otp         Verify email OTP on signup
POST   /auth/login              Returns partial JWT, pending 2FA
POST   /auth/totp/verify        Complete login with TOTP code
POST   /auth/otp/send           Send email OTP for 2FA step
POST   /auth/otp/verify         Complete login with email OTP
POST   /auth/refresh            Refresh access token
GET    /auth/sessions           List all active sessions
DELETE /auth/sessions/:id       Revoke a session
```

#### Events
```
GET    /events?from=&to=        Fetch events in date range
POST   /events                  Create event (+ recurring expansion)
PATCH  /events/:id              Update event
DELETE /events/:id              Delete (single or recurring series)
GET    /events/search?q=        Full-text search
```

#### Tasks
```
GET    /tasks?filter=today|overdue|priority:high
POST   /tasks
PATCH  /tasks/:id               Update (includes marking complete)
DELETE /tasks/:id
GET    /tasks/history           Completed tasks
GET    /tasks/streak            Current streak data
```

#### Reminders
```
GET    /reminders?event_id=
POST   /reminders
PATCH  /reminders/:id           Update status (snooze/done/skip)
DELETE /reminders/:id
POST   /reminders/:id/checkin   Process check-in response (calls Claude NLP)
```

#### PA / Read My Day
```
GET    /pa/today-briefing       Returns structured day summary
POST   /pa/parse-time           Claude NLP: parse "in 2 hours" → ISO timestamp
```

#### WebSocket
```
WS     /realtime                Authenticated WebSocket channel
  ← event:created / event:updated / event:deleted
  ← task:created / task:updated / task:deleted
  ← reminder:fire               Triggers check-in UI on all devices
  ← sync:status                 Indicator for sync animation
```

---

## 4. Reminder Engine (The PA Core)

### 4.1 BullMQ Queue Architecture

```
┌─────────────────────────────────────────────────────┐
│                   BullMQ (Redis)                    │
│                                                     │
│  Queue: reminder-scheduler                          │
│    Job: { reminderId, userId, fireAt }              │
│    → Delayed job, fires at exact fireAt timestamp   │
│                                                     │
│  Queue: push-delivery                               │
│    Job: { userId, platform, payload }               │
│    → Sends FCM (Android) or Web Push (browser)      │
│                                                     │
│  Queue: re-notifier                                 │
│    Job: { reminderId, retryAt }                     │
│    → If no check-in response within 5 min, re-fire  │
└─────────────────────────────────────────────────────┘
```

### 4.2 Check-in Flow

```
1. BullMQ job fires at reminder.fire_at
2. Push notification sent to all user devices
3. WebSocket event `reminder:fire` broadcast
4. Client shows full-screen check-in dialog
5. User selects:
   a. ✅ Done     → PATCH /reminders/:id { status: 'done' }
                   → Streak counter incremented
                   → TTS: "Great job completing [task]!"
   b. ⏰ Snooze   → User types/speaks "in 30 minutes"
                   → POST /pa/parse-time { input, context }
                   → Claude API returns ISO timestamp
                   → New BullMQ job created at parsed time
                   → TTS: "Got it. I'll remind you at [time]."
   c. 🚫 Skip     → PATCH /reminders/:id { status: 'skipped' }
```

### 4.3 Claude NLP Integration (Time Parsing)

```javascript
// POST /pa/parse-time
const parseNaturalTime = async (input, referenceTime) => {
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 100,
    system: `You are a time parser. Given a natural language time expression and a reference time, 
             return ONLY a valid ISO 8601 datetime string. No explanation. No other text.
             Reference time: ${referenceTime.toISOString()}
             User timezone: ${userTimezone}`,
    messages: [{ role: 'user', content: input }]
  });
  return new Date(response.content[0].text.trim());
};
```

---

## 5. Security Architecture

### 5.1 Auth Flow

```
Signup:
  email + password → bcrypt hash → store user
  → send 6-digit OTP to email (expires 10 min)
  → verify OTP → account activated

Login (2FA via TOTP):
  email + password → validate → issue partial JWT (scope: 2fa-pending)
  → user enters TOTP from authenticator → validate with speakeasy
  → issue full JWT (access 15min, refresh 7 days)
  → create session record with device + IP

Login (2FA via Email OTP):
  email + password → validate → send 6-digit OTP
  → verify OTP → full JWT issued

Session Management:
  Every request validates JWT + checks session.revoked = false
  User can see all sessions: device, IP, last active
  Remote revoke: sets session.revoked = true → next request rejected
```

### 5.2 Encryption

- **In transit**: TLS 1.3 enforced via Caddy (HSTS, OCSP stapling)
- **At rest**: Sensitive fields (name, notes, descriptions) encrypted with AES-256-GCM
  - Key derived from user's hashed password via PBKDF2 (100k iterations)
  - IV stored alongside ciphertext in DB
  - DB-level RLS ensures row isolation regardless of app-level bugs
- **Android**: `EncryptedSharedPreferences` for tokens, `FLAG_SECURE` on check-in + auth screens
- **TOTP**: Secret encrypted in DB, never exposed in API responses

---

## 6. Real-Time Sync Architecture

```
┌──────────────┐      ┌──────────────┐      ┌──────────────┐
│  Android App │      │  Backend     │      │  Web Browser │
│  (Kotlin)    │      │  (Fastify)   │      │  (React)     │
└──────┬───────┘      └──────┬───────┘      └──────┬───────┘
       │ REST PATCH          │                     │
       │ /events/:id ──────► │ Write to DB         │
       │                     │ Broadcast WS event ─┼──► render update (~1s)
       │ ◄── WS event:updated│                     │
       │ Update local cache  │                     │
```

### Offline Support
- Web: Service Worker queues mutations in IndexedDB → replays on reconnect
- Android: Room DB as local cache → WorkManager syncs on connectivity restored
- Conflict resolution: last-write-wins via `updated_at` timestamp comparison

---

## 7. Feature Implementation Notes

### 7.1 Calendar (Web)

```jsx
// FullCalendar integration
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';

<FullCalendar
  plugins={[dayGridPlugin, timeGridPlugin]}
  initialView="dayGridMonth"
  events={events}
  eventColor={event.color}
  eventClick={handleEventClick}
  headerToolbar={{
    left: 'prev,next today',
    center: 'title',
    right: 'dayGridMonth,timeGridWeek,timeGridDay'
  }}
/>
```

### 7.2 Read My Day (TTS)

```javascript
// Web Speech API
const readMyDay = (events) => {
  const utterance = new SpeechSynthesisUtterance(buildScript(events));
  utterance.rate = 0.95;
  utterance.pitch = 1.0;
  window.speechSynthesis.speak(utterance);
};

const buildScript = (events) => {
  const greetings = ['Good morning', 'Good afternoon', 'Good evening'];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? greetings[0] : hour < 17 ? greetings[1] : greetings[2];
  const lines = events.map(e =>
    `At ${format(e.start, 'h:mm a')}, ${e.title}${e.location ? ` at ${e.location}` : ''}.`
  );
  return `${greeting}. You have ${events.length} events today. ${lines.join(' ')}`;
};
```

### 7.3 Completion Streak Counter

```sql
-- On task completion
UPDATE tasks SET completed = TRUE, completed_at = NOW() WHERE id = $1;

-- Streak logic (daily streak)
WITH recent AS (
  SELECT DATE(completed_at) as day
  FROM tasks
  WHERE user_id = $1 AND completed = TRUE
  GROUP BY DATE(completed_at)
  ORDER BY day DESC
)
SELECT COUNT(*) as streak FROM (
  SELECT day, LAG(day) OVER (ORDER BY day DESC) as prev
  FROM recent
) t WHERE day - prev = 1 OR prev IS NULL;
```

### 7.4 Recurring Events

```javascript
// Recurrence rule stored as JSONB
// { type: 'weekly', interval: 1, days: ['Mon', 'Wed', 'Fri'], until: '2025-12-31' }

// On event fetch, expand recurrence within date range using `rrule` npm package
import { RRule } from 'rrule';
const rule = new RRule({
  freq: RRule.WEEKLY,
  interval: event.recurrenceRule.interval,
  byweekday: event.recurrenceRule.days.map(d => RRule[d.toUpperCase().slice(0,2)]),
  until: new Date(event.recurrenceRule.until)
});
const occurrences = rule.between(rangeStart, rangeEnd);
```

---

## 8. Docker Compose Stack

```yaml
version: '3.9'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: chronopa
      POSTGRES_USER: chrono
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redisdata:/data

  backend:
    build: ./backend
    environment:
      DATABASE_URL: postgres://chrono:${DB_PASSWORD}@postgres:5432/chronopa
      REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY}
      JWT_SECRET: ${JWT_SECRET}
      ENCRYPTION_MASTER_KEY: ${ENCRYPTION_MASTER_KEY}
      FCM_SERVER_KEY: ${FCM_SERVER_KEY}
      VAPID_PUBLIC_KEY: ${VAPID_PUBLIC_KEY}
      VAPID_PRIVATE_KEY: ${VAPID_PRIVATE_KEY}
    depends_on:
      - postgres
      - redis

  frontend:
    build: ./frontend
    environment:
      VITE_API_URL: https://chronopa.yourdomain.com/api/v1
      VITE_WS_URL: wss://chronopa.yourdomain.com/realtime

  caddy:
    image: caddy:2-alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data

volumes:
  pgdata:
  redisdata:
  caddy_data:
```

```caddy
# Caddyfile
chronopa.yourdomain.com {
  reverse_proxy /api/* backend:3000
  reverse_proxy /realtime backend:3000
  reverse_proxy frontend:5173
  
  header {
    Strict-Transport-Security "max-age=31536000; includeSubDomains"
    X-Content-Type-Options nosniff
    X-Frame-Options DENY
  }
}
```

---

## 9. Android Project Structure

```
app/
├── data/
│   ├── local/
│   │   ├── AppDatabase.kt          (Room)
│   │   ├── dao/EventDao.kt
│   │   ├── dao/TaskDao.kt
│   │   └── dao/ReminderDao.kt
│   ├── remote/
│   │   ├── ApiService.kt           (Retrofit)
│   │   └── WebSocketClient.kt
│   └── repository/
│       ├── EventRepository.kt
│       └── TaskRepository.kt
├── domain/
│   ├── model/Event.kt
│   ├── model/Task.kt
│   └── model/Reminder.kt
├── presentation/
│   ├── calendar/CalendarScreen.kt
│   ├── tasks/TasksScreen.kt
│   ├── checkin/CheckInDialog.kt     (Full-screen PA check-in)
│   ├── today/TodayScreen.kt
│   └── settings/SettingsScreen.kt
├── service/
│   ├── ChronoFcmService.kt          (FCM receiver)
│   ├── TtsService.kt                (TextToSpeech)
│   └── SyncWorker.kt                (WorkManager)
└── security/
    ├── BiometricHelper.kt
    ├── EncryptionHelper.kt
    └── SessionManager.kt
```

---

## 10. Development Phases

### Phase 1 — Backend Core (Weeks 1–3)
- PostgreSQL schema + RLS policies
- Auth: signup → email OTP → login → TOTP/email OTP → JWT
- CRUD APIs: events, tasks, reminders
- BullMQ reminder scheduler + re-notifier
- WebSocket real-time broadcast

### Phase 2 — Web Frontend (Weeks 4–6)
- React app scaffolding with Vite + Tailwind
- FullCalendar integration (Month/Week/Day views)
- Task list with swipe-to-complete animation
- Check-in dialog (modal with voice TTS)
- Service Worker PWA + Web Push + offline queue
- Session management screen + 2FA setup

### Phase 3 — Android App (Weeks 7–10)
- Kotlin + Jetpack Compose project setup
- Room DB + Retrofit sync layer
- Calendar Compose component (month/week/day)
- FCM integration + check-in notification screen
- BiometricPrompt + FLAG_SECURE
- TTS "Read my day" + SpeechRecognizer input

### Phase 4 — PA Intelligence (Week 11)
- Claude API integration for time parsing
- "Read my day" script builder
- Natural language snooze flow end-to-end
- Streak gamification + history

### Phase 5 — Hardening & Deploy (Week 12)
- Docker Compose finalization
- Oracle Cloud Free Tier setup
- Caddy TLS + HSTS
- GitHub Actions CI/CD
- Security audit: RLS, TOTP, AES, FLAG_SECURE

---

## 11. Free Resource Budget

| Resource | Cost |
|---|---|
| Oracle Cloud VPS (4 OCPU / 24GB RAM) | **$0/month** |
| Let's Encrypt TLS via Caddy | **$0** |
| Firebase Cloud Messaging | **$0** (free tier) |
| Anthropic API (time parsing only) | ~$0.01 per 100 snooze requests |
| Domain | ~$1–10/year |
| GitHub Actions CI/CD | **$0** (2000 min/month free) |
| **Total ongoing** | **~$0–$1/month** |

---

*Generated: ChronoPA v2 Technical Blueprint — Santosh | July 2026*
