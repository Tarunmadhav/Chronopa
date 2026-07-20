# CLAUDE.md — ChronoPA v2 Session Memory
> Auto-read by Claude Code on every session start. Last updated by SA-13.

## WHAT THIS PROJECT IS
ChronoPA v2 — fully self-hosted AI-powered personal assistant app.
Web (React PWA) + Android (Kotlin/Compose). Running on Windows home server via Docker.
Stack: Fastify + PostgreSQL 16 + Redis + BullMQ + AI Router (Anthropic Claude, Gemini, NVIDIA) + FCM + WebSocket.

## CURRENT BUILD STATUS
[Read memory/project-state.md for latest — this is the summary:]
- Phases 1–6: ✅ ALL COMPLETE
- App running at: http://localhost
- Android APK at: android/app/build/outputs/apk/debug/app-debug.apk

## IMMEDIATE CONTEXT — READ FIRST ON EVERY SESSION
Before doing ANYTHING, run:
```bash
cat E:\ChronoPA\memory\project-state.md
cat E:\ChronoPA\memory\phase-log.md
```
These tell you exactly where things stand and what was last changed.

## PROJECT ROOT
E:\ChronoPA\

## KEY FILE LOCATIONS
```
backend/src/
  index.ts              ← Fastify app entry, all plugins + routes registered
  routes/               ← auth, events, tasks, reminders, pa, push, health
  services/             ← auth, events, tasks, reminders, pa, push, email
  db/client.ts          ← PostgreSQL pool + withUser(userId, fn) RLS helper
  db/migrations/        ← 001–008 SQL migrations
  queue/index.ts        ← BullMQ queues: reminderQueue, pushQueue, renotifyQueue
  queue/workers/        ← reminder.worker, renotify.worker, push.worker
  realtime/server.ts    ← wsServer: register(), broadcastToUser(), broadcastAll()
  utils/encryption.ts   ← encrypt(), decrypt(), encryptField(), decryptField()
  utils/jwt.ts          ← generateAccessToken(), generateRefreshToken(), hashToken()
  ai/router.ts          ← AI Provider Router (vendor-agnostic AI provider switching)
  middleware/auth.ts    ← requireAuth, requirePendingAuth

frontend/src/
  App.tsx               ← Router, dark mode, CheckInDialog always mounted, WS init
  pages/                ← Login, Signup, Calendar, Tasks, Today, Settings
  components/           ← CheckInDialog, EventDialog, TaskItem, SyncIndicator
  store/index.ts        ← Zustand: authStore, eventsStore, tasksStore, remindersStore, uiStore
  lib/api.ts            ← Axios with token injection + 401 refresh retry
  lib/ws.ts             ← WebSocket client, auto-reconnect, dispatches to store
  lib/pushManager.ts    ← Web Push subscription + VAPID
  sw.ts                 ← Service Worker: Workbox, push handler, background sync

android/app/src/main/java/com/santosh/chronopa/
  data/local/           ← Room DB, DAOs, entities
  data/remote/          ← Retrofit ApiService, AuthInterceptor
  data/repository/      ← EventRepository, TaskRepository, AuthRepository
  domain/model/         ← Clean domain models
  presentation/         ← All Compose screens + ViewModels
  service/              ← ChronoFcmService, TtsService, SyncWorker
  security/             ← BiometricHelper, EncryptionHelper

infrastructure/
  docker-compose.yml    ← Full stack: postgres, redis, backend, frontend, caddy
  Caddyfile             ← Reverse proxy: :80, /api/*, /realtime, /push/*

scripts/
  start.bat / stop.bat / restart.bat / logs.bat
  backup.bat / migrate.bat / update.bat
```

## CRITICAL PATTERNS — NEVER FORGET THESE

### RLS Pattern (ALL DB queries must use this)
```typescript
// CORRECT — sets RLS context before query
await withUser(userId, async (client) => {
  const { rows } = await client.query('SELECT * FROM events WHERE user_id = $1', [userId]);
  return rows;
});

// WRONG — bypasses RLS
const { rows } = await db.query('SELECT * FROM events WHERE user_id = $1', [userId]);
```

### Encryption Pattern (sensitive fields only)
```typescript
// Encrypt before INSERT/UPDATE
description: encryptField(data.description, userId)

// Decrypt after SELECT
description: decryptField(row.description, userId)

// Encrypted fields: events.description, events.location, tasks.notes, users.encrypted_name
// NOT encrypted: titles, times, IDs (needed for search/indexing)
```

### Auth Token Pattern
```typescript
// Step 1 login → pendingToken (scope: '2fa-pending')
// Step 2 2FA verify → { accessToken (15min), refreshToken (7days) }
// All API calls: Authorization: Bearer <accessToken>
// Refresh: POST /auth/refresh with { refreshToken }
```

### BullMQ Reminder Pattern
```typescript
// Schedule: delayed job fires at exact timestamp
await scheduleReminder(reminderId, userId, fireAt, eventId);

// Cancel: removes BullMQ job by stored bull_job_id
await cancelReminder(reminderId);

// After fire: broadcasts WS reminder:fire + enqueues renotify job (5min delay)
```

### WebSocket Broadcast Pattern
```typescript
// After EVERY DB write in services:
wsServer.broadcastToUser(userId, {
  type: 'event:created', // or updated/deleted/task:created/etc
  payload: { ...entity }
});
```

## AGENT SYSTEM
If you need to run agents again:
```bash
# Resume any phase
claude --system-prompt E:\ChronoPA\agents\00_MANAGER_AGENT.md "Resume from [phase]"

# Single agent
claude --system-prompt E:\ChronoPA\agents\SA-[XX]_[NAME].md "Run SA-[XX] for ChronoPA v2"

# Sync Obsidian
claude --system-prompt E:\ChronoPA\agents\SA-13_OBSIDIAN_SYNC_AGENT.md "Sync vault"
```

## ENVIRONMENT
- OS: Windows (home server)
- Docker Desktop: running
- App URL: http://localhost
- LAN URL: http://[PC-LAN-IP] (run ipconfig to find)
- Android emulator: http://10.0.2.2
- Obsidian vault: %USERPROFILE%\Documents\Obsidian\ChronoPA-Dev\

## .ENV KEYS THAT NEED HUMAN INPUT
```
ANTHROPIC_API_KEY   ← console.anthropic.com
SMTP_USER           ← Gmail address
SMTP_PASS           ← Gmail App Password
FCM_SERVER_KEY      ← Firebase Console
```
Everything else was auto-generated by setup.sh.

## MEMORY FILES (always read before acting)
```
E:\ChronoPA\memory\
  project-state.md    ← Current build state + phase checklist
  api-contracts.md    ← All endpoint shapes (source of truth)
  decisions.md        ← All autonomous decisions made by agents
  schema.md           ← DB tables, columns, indexes
  phase-log.md        ← What each phase built with timestamps
  sa-signals.md       ← Completion signals from each agent
```

## OBSIDIAN VAULT
Full docs, setup guides, feature specs, architecture notes:
%USERPROFILE%\Documents\Obsidian\ChronoPA-Dev\00-Home.md

## WHEN ASKED TO ADD A FEATURE
1. Read memory/project-state.md
2. Read memory/api-contracts.md
3. Identify which service + route + store + screen needs to change
4. Follow the RLS and encryption patterns above
5. After writing code: broadcast WS event, update memory files, sync Obsidian

## WHEN ASKED TO FIX A BUG
1. Read docker compose logs: `docker compose -f E:\ChronoPA\infrastructure\docker-compose.yml logs [service]`
2. Check the relevant service file
3. Fix, rebuild: `docker compose build [service] && docker compose up -d --no-deps [service]`

## WHEN ASKED TO RESUME AFTER A LONG BREAK
Run: `cat E:\ChronoPA\memory\phase-log.md` — it has timestamped entries of everything built.
Then: `cat E:\ChronoPA\memory\project-state.md` — current status.
Then answer questions from there.