# ChronoPA v2 — Session Context Bootstrap
> Written by SA-13. Read this at the start of every session.

## One-Line Summary
Self-hosted AI personal assistant — Fastify API + PostgreSQL + Redis + React PWA + Kotlin Android — running on Windows home server via Docker Compose at http://localhost.

## Build Complete
ALL 6 PHASES DONE. App is running. No pending build tasks.

## If asked to add a feature, the checklist is:
- [ ] Backend: service method → route handler → Zod validation → RLS via withUser() → encrypt sensitive fields → broadcast WS event
- [ ] Frontend: Zustand action → API call → WS handler → Compose component or React component
- [ ] Android: Repository method → ViewModel → Compose screen → Room update
- [ ] Memory: append to decisions.md → update project-state.md → sync Obsidian

## Port Map
| Service | Internal | External |
|---------|----------|----------|
| Caddy | 80, 443 | 80, 443 |
| Backend | 3000 | via Caddy only |
| Frontend | 80 (nginx) | via Caddy only |
| PostgreSQL | 5432 | internal only |
| Redis | 6379 | internal only |

## Auth Flow Summary
signup → email OTP verify → login → TOTP or email OTP → JWT (access 15m + refresh 7d) → session row

## Encryption Summary
AES-256-GCM. Per-user key via PBKDF2(masterKey, userId, 100000). Encrypted: description, location, notes, name. Not encrypted: titles, times.

## Queue Summary
BullMQ on Redis. Queues: reminder-scheduler, push-delivery, re-notifier. All workers started in backend/src/index.ts.

## WebSocket Summary
ws://localhost/realtime?token=accessToken. JWT verified on connect. broadcastToUser() called after every DB write.