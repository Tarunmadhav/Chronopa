# ChronoPA v2 — Architectural Decisions Log
> Appended by agents when making autonomous decisions. Never deleted.

## Decision Format
```
[SA-XX] [timestamp] Decision: [what was decided]
Reason: [why]
Impact: [what it affects]
```

## Pre-seeded Decisions (from blueprint)

[BLUEPRINT] Stack: Node.js 20 + Fastify for backend
Reason: Async-first, fast JSON serialization, schema validation built-in
Impact: All backend agents use Fastify

[BLUEPRINT] Stack: PostgreSQL 16 with Row-Level Security
Reason: Built-in RLS for user data isolation, JSONB for recurrence rules, full-text search
Impact: DB agent must enable RLS on all tables; all queries use SET LOCAL app.current_user_id

[BLUEPRINT] Stack: BullMQ + Redis for reminder queue
Reason: Delayed jobs with exact timestamps, re-notifier pattern, job IDs for cancellation
Impact: Queue agent owns BullMQ; reminder CRUD must call scheduleReminder/cancelReminder

[BLUEPRINT] Stack: React 18 + Vite + Tailwind + FullCalendar
Reason: FullCalendar is free open source, Tailwind eliminates CSS conflicts
Impact: Web agent must use FullCalendar for all calendar views, no custom grid

[BLUEPRINT] Stack: Kotlin + Jetpack Compose for Android
Reason: Modern Android, Material You design, Compose is now the standard
Impact: No XML layouts, all UI in Compose

[BLUEPRINT] Auth: TOTP primary, email OTP fallback (not both required)
Reason: Simpler UX — user chooses one method
Impact: Auth service must check which method user has enabled

[BLUEPRINT] Encryption: AES-256-GCM with per-user PBKDF2 keys
Reason: Even if DB is compromised, individual user keys protect each user's data
Impact: Encrypt: description, location, notes, name. Do NOT encrypt indexed fields (title, start_time, end_time)

[BLUEPRINT] NLP: Only Claude API, no local NLP
Reason: Time parsing is infrequent (only on snooze), cost ~$0.01/100 requests
Impact: Requires ANTHROPIC_API_KEY; add fallback error if API fails (default to +30min)

[SA-01] [SA-02] 2026-07-19 Decision: Created infrastructure and database files as per agent specifications.
Reason: To complete Phase 1 setup without requiring Docker daemon in the current environment.
Impact: All necessary files for Docker Compose, database migrations, and DB client are present and ready for use when Docker is available.

[SA-13] 2026-07-20 Decision: Implemented AI Provider Router for vendor-agnostic AI provider switching.
Reason: To enable seamless switching between AI providers (Anthropic, Gemini, NVIDIA) based on cost, latency, and availability while maintaining a unified interface for the Personal Assistant service.
Impact: Added AI router service (backend/src/ai/router.ts), updated CLAUDE.md documentation, created AI-Provider-Router.md documentation, and updated Stack Decisions documentation.