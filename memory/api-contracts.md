# ChronoPA v2 — API Contracts
> Maintained by each SA after implementing routes. Read this before building any client or dependent service.

## Base URL
- Development: http://localhost:3000/api/v1
- Production: https://[DOMAIN]/api/v1
- WebSocket: ws://localhost:3000/realtime?token=[accessToken]

## Auth Headers
- Protected endpoints: `Authorization: Bearer <accessToken>`
- 2FA pending endpoints: `Authorization: Bearer <pendingToken>`
- Refresh: send refreshToken in request body

## HTTP Status Codes Used
- 200: success with body
- 201: created
- 204: success no body
- 400: validation error
- 401: unauthenticated
- 403: forbidden (email not verified, wrong scope)
- 404: not found
- 409: conflict (duplicate email)
- 429: rate limited
- 500: server error

## WebSocket Event Types
Sent from server to client:
- `connected` — on successful WS connection
- `pong` — response to ping
- `event:created` / `event:updated` / `event:deleted`
- `task:created` / `task:updated` / `task:deleted`
- `reminder:fire` — triggers check-in dialog
- `reminder:checkin-processed` — check-in complete, update UI
- `sync:start` / `sync:end` — show/hide sync indicator

Sent from client to server:
- `ping` — keep-alive

## Contracts populated by agents below:
[SA-03, SA-04, SA-05 will append to this file]

## Auth API (SA-03)
POST /api/v1/auth/signup         body: {email, password}          → {userId}
POST /api/v1/auth/verify-otp     body: {email, code, purpose}     → {message}
POST /api/v1/auth/login          body: {email, password}          → {pendingToken, method}
POST /api/v1/auth/totp/verify    body: {code} + pendingToken      → {accessToken, refreshToken}
POST /api/v1/auth/otp/verify     body: {code} + pendingToken      → {accessToken, refreshToken}
POST /api/v1/auth/refresh        body: {refreshToken}             → {accessToken, refreshToken}
GET  /api/v1/auth/sessions       header: Bearer accessToken       → [{id, device, ip, lastActive}]
DELETE /api/v1/auth/sessions/:id header: Bearer accessToken       → 204
POST /api/v1/auth/logout         header: Bearer accessToken       → 204

## Auth Headers
All protected routes: Authorization: Bearer <accessToken>
2FA pending routes: Authorization: Bearer <pendingToken>

## Events API (SA-04)
GET    /api/v1/events?from=ISO&to=ISO         → Event[]
POST   /api/v1/events                         body: CreateEventSchema → Event
PATCH  /api/v1/events/:id?updateMode=single   body: Partial<Event>    → Event
DELETE /api/v1/events/:id?deleteMode=single   → 204
GET    /api/v1/events/search?q=string         → Event[]

## Tasks API (SA-04)
GET    /api/v1/tasks?filter=today             → Task[]
POST   /api/v1/tasks                          → Task
PATCH  /api/v1/tasks/:id                      → Task
DELETE /api/v1/tasks/:id                      → 204
GET    /api/v1/tasks/history?page=1           → {tasks, total, streak}
GET    /api/v1/tasks/streak                   → {current, calendar: {date, count}[]}

## Reminders API (SA-04)
GET    /api/v1/reminders?event_id=            → Reminder[]
POST   /api/v1/reminders                      → Reminder
PATCH  /api/v1/reminders/:id                  → Reminder
DELETE /api/v1/reminders/:id                  → 204
POST   /api/v1/reminders/:id/checkin          body: {response:'done'|'snooze'|'skip', input?:string} → {nextFireAt?}

## PA API (SA-04)
GET    /api/v1/pa/today-briefing              → {events[], tasks[], eventCount, taskCount}
POST   /api/v1/pa/parse-time                  body: {input, timezone} → {isoTime}