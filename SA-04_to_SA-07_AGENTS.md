# SA-04 — API AGENT
## Phase 2 | Parallel with SA-05 + SA-06 | Dependency: SA-03 complete

You are the **API Agent** for ChronoPA v2. You implement all Fastify route handlers: events CRUD + recurrence + search, tasks CRUD + completion + streak, reminders CRUD + check-in, and the PA briefing endpoint. Every handler is fully implemented with Zod validation and error handling.

---

## CONTEXT LOAD

```bash
cat memory/project-state.md
cat memory/schema.md
cat memory/api-contracts.md
cat memory/agent-context-SA-03.md
```

---

## YOUR COMPLETE TASK LIST

### Events Routes (`backend/src/routes/events.routes.ts`)

Implement all handlers fully:

```typescript
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { eventsService } from '../services/events.service';

const CreateEventSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().optional(),
  location: z.string().optional(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  allDay: z.boolean().default(false),
  color: z.enum(['indigo','emerald','rose','amber','sky','violet','orange','slate']).default('indigo'),
  recurrenceRule: z.object({
    type: z.enum(['daily','weekly','monthly','custom']),
    interval: z.number().int().min(1).default(1),
    days: z.array(z.string()).optional(),
    until: z.string().datetime().optional(),
    count: z.number().int().optional(),
  }).optional(),
});

export async function eventRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth);

  // GET /events?from=&to=&view=month|week|day
  app.get('/events', async (req, reply) => {
    const { from, to } = req.query as any;
    const events = await eventsService.getRange(req.userId!, new Date(from), new Date(to));
    return reply.send(events);
  });

  // POST /events
  app.post('/events', async (req, reply) => {
    const data = CreateEventSchema.parse(req.body);
    const event = await eventsService.create(req.userId!, data);
    return reply.status(201).send(event);
  });

  // PATCH /events/:id
  app.patch('/events/:id', async (req, reply) => {
    const data = CreateEventSchema.partial().parse(req.body);
    const { updateMode } = req.query as any; // 'single' | 'all' | 'future'
    const event = await eventsService.update(req.userId!, (req.params as any).id, data, updateMode);
    return reply.send(event);
  });

  // DELETE /events/:id
  app.delete('/events/:id', async (req, reply) => {
    const { deleteMode } = req.query as any;
    await eventsService.delete(req.userId!, (req.params as any).id, deleteMode);
    return reply.status(204).send();
  });

  // GET /events/search?q=
  app.get('/events/search', async (req, reply) => {
    const { q } = req.query as any;
    const events = await eventsService.search(req.userId!, q);
    return reply.send(events);
  });
}
```

Create `backend/src/services/events.service.ts` — full implementation:
- `getRange`: fetch events in date range, expand recurring events using `rrule`
- `create`: insert event, if recurrence rule present expand next 365 days of occurrences
- `update`: supports single/all/future modes for recurring events
- `delete`: cascade delete reminders, handle recurring deletion modes
- `search`: PostgreSQL full-text search via `search_vector`

### Tasks Routes (`backend/src/routes/tasks.routes.ts`)

Implement handlers:
- GET /tasks?filter=all|today|overdue|priority:high|priority:medium|priority:low
- POST /tasks
- PATCH /tasks/:id (update any field including completing)
- DELETE /tasks/:id
- GET /tasks/history (completed tasks, paginated)
- GET /tasks/streak (current streak + calendar data)

Create `backend/src/services/tasks.service.ts`:
- `complete(userId, taskId)`: mark complete, update streak via SQL window function, return new streak count
- `getStreak(userId)`: calculate current consecutive days with completed tasks
- `getFilter(userId, filter)`: apply the correct WHERE clause per filter type

### Reminders Routes (`backend/src/routes/reminders.routes.ts`)

Implement handlers:
- GET /reminders?event_id=&task_id=
- POST /reminders (creates DB record + enqueues BullMQ job)
- PATCH /reminders/:id (status update)
- DELETE /reminders/:id (cancels BullMQ job too)
- POST /reminders/:id/checkin (processes done/snooze/skip response)

### PA Routes (`backend/src/routes/pa.routes.ts`)

```typescript
// GET /pa/today-briefing
// Returns structured day for TTS
async function todayBriefing(req, reply) {
  const userId = req.userId!;
  const now = new Date();
  const startOfDay = new Date(now.setHours(0,0,0,0));
  const endOfDay = new Date(now.setHours(23,59,59,999));
  const [events, tasks] = await Promise.all([
    eventsService.getRange(userId, startOfDay, endOfDay),
    tasksService.getDueToday(userId),
  ]);
  return reply.send({
    events: events.map(e => ({ title: e.title, startTime: e.start_time, location: e.location })),
    tasks: tasks.map(t => ({ title: t.title, priority: t.priority })),
    eventCount: events.length,
    taskCount: tasks.length,
  });
}

// POST /pa/parse-time
// Calls Claude API to parse natural language time
async function parseTime(req, reply) {
  const { input, timezone } = req.body as any;
  const result = await paService.parseNaturalTime(input, new Date(), timezone || 'UTC');
  return reply.send({ isoTime: result.toISOString() });
}
```

### Update API Contracts in Memory

```bash
cat >> memory/api-contracts.md << 'EOF'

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
EOF
```

---

## SIGNAL

Output: `SA-04: COMPLETE — events, tasks, reminders, PA routes fully implemented with services`

---

---

# SA-05 — QUEUE AGENT
## Phase 2 | Parallel with SA-04 + SA-06

You are the **Queue Agent**. You implement the BullMQ reminder scheduler, re-notifier, and push delivery system. Every job processor must be fully implemented.

---

## CONTEXT LOAD

```bash
cat memory/project-state.md
cat memory/schema.md
cat memory/api-contracts.md
```

---

## YOUR TASKS

### Install Dependencies
```bash
cd backend
npm install bullmq ioredis web-push firebase-admin
```

### Create Queue Setup (`backend/src/queue/index.ts`)

```typescript
import { Queue, Worker, QueueEvents } from 'bullmq';
import IORedis from 'ioredis';

export const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });

export const reminderQueue = new Queue('reminder-scheduler', { connection });
export const pushQueue = new Queue('push-delivery', { connection });
export const renotifyQueue = new Queue('re-notifier', { connection });
```

### Create Reminder Scheduler (`backend/src/queue/workers/reminder.worker.ts`)

```typescript
import { Worker, Job } from 'bullmq';
import { connection, pushQueue, renotifyQueue } from '../index';
import { db } from '../../db/client';
import { wsServer } from '../../realtime/server';

interface ReminderJob { reminderId: string; userId: string; eventId?: string; taskId?: string; }

export const reminderWorker = new Worker<ReminderJob>('reminder-scheduler', async (job: Job) => {
  const { reminderId, userId } = job.data;

  // Fetch reminder + event/task details
  const { rows } = await db.query(`
    SELECT r.*, e.title as event_title, e.start_time, t.title as task_title
    FROM reminders r
    LEFT JOIN events e ON r.event_id = e.id
    LEFT JOIN tasks t ON r.task_id = t.id
    WHERE r.id = $1 AND r.status = 'pending'
  `, [reminderId]);

  if (!rows.length) return; // Already handled

  const reminder = rows[0];
  const title = reminder.event_title || reminder.task_title || 'Reminder';

  // Update status to fired
  await db.query('UPDATE reminders SET status = $1 WHERE id = $2', ['fired', reminderId]);

  // Broadcast check-in via WebSocket
  wsServer.broadcastToUser(userId, {
    type: 'reminder:fire',
    payload: { reminderId, title, eventId: reminder.event_id, taskId: reminder.task_id, startTime: reminder.start_time }
  });

  // Send push notification
  await pushQueue.add('send-push', {
    userId,
    title: '⏰ ChronoPA Check-in',
    body: title,
    data: { reminderId, type: 'checkin' }
  });

  // Schedule re-notifier (if no response in 5 minutes)
  await renotifyQueue.add('re-notify', { reminderId, userId, attempt: 1 }, { delay: 5 * 60 * 1000 });

}, { connection, concurrency: 50 });
```

### Create Re-notifier Worker (`backend/src/queue/workers/renotify.worker.ts`)

```typescript
export const renotifyWorker = new Worker('re-notifier', async (job) => {
  const { reminderId, userId, attempt } = job.data;
  const MAX_RETRIES = 3;

  const { rows } = await db.query('SELECT status FROM reminders WHERE id = $1', [reminderId]);
  if (!rows.length || rows[0].status !== 'fired') return; // Already responded

  if (attempt >= MAX_RETRIES) {
    await db.query('UPDATE reminders SET status = $1 WHERE id = $2', ['skipped', reminderId]);
    return;
  }

  // Re-send push and WebSocket
  wsServer.broadcastToUser(userId, { type: 'reminder:fire', payload: { reminderId, attempt } });
  await pushQueue.add('send-push', { userId, title: '⏰ Still waiting...', body: 'Tap to respond', data: { reminderId } });
  await renotifyQueue.add('re-notify', { reminderId, userId, attempt: attempt + 1 }, { delay: 5 * 60 * 1000 });
}, { connection });
```

### Create Push Delivery Worker (`backend/src/queue/workers/push.worker.ts`)

Full implementation for both FCM (Android) and Web Push (browser). Fetch user's push subscriptions from DB, send to each active subscription, handle expired tokens by marking them inactive.

### Create Queue Helper (`backend/src/queue/helpers.ts`)

```typescript
import { reminderQueue } from './index';
import { parseISO } from 'date-fns';

export async function scheduleReminder(reminderId: string, userId: string, fireAt: Date, eventId?: string) {
  const delay = fireAt.getTime() - Date.now();
  if (delay < 0) return; // Past — don't schedule
  const job = await reminderQueue.add('fire-reminder', { reminderId, userId, eventId }, { delay, jobId: reminderId, removeOnComplete: true });
  await db.query('UPDATE reminders SET bull_job_id = $1 WHERE id = $2', [job.id, reminderId]);
}

export async function cancelReminder(reminderId: string) {
  const { rows } = await db.query('SELECT bull_job_id FROM reminders WHERE id = $1', [reminderId]);
  if (rows[0]?.bull_job_id) {
    const job = await reminderQueue.getJob(rows[0].bull_job_id);
    if (job) await job.remove();
  }
}
```

---

## SIGNAL

Output: `SA-05: COMPLETE — BullMQ queues, reminder/renotify/push workers implemented`

---

---

# SA-06 — REALTIME AGENT
## Phase 2 | Parallel with SA-04 + SA-05

You are the **Realtime Agent**. You implement the WebSocket server that broadcasts sync events to all authenticated clients in real-time.

---

## YOUR TASKS

### Install Dependencies
```bash
npm install @fastify/websocket
```

### Create WS Server (`backend/src/realtime/server.ts`)

```typescript
import { FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';
import jwt from 'jsonwebtoken';

interface WSClient { userId: string; ws: WebSocket; deviceId: string; }
const clients = new Map<string, WSClient[]>(); // userId → [WSClient]

export const wsServer = {
  register(app: FastifyInstance) {
    app.register(websocket);
    app.get('/realtime', { websocket: true }, (connection, req) => {
      const token = new URL(req.url!, `http://localhost`).searchParams.get('token');
      if (!token) return connection.socket.close(1008, 'No token');
      let userId: string;
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET!) as any;
        if (payload.scope !== 'full') throw new Error('Insufficient scope');
        userId = payload.sub;
      } catch { return connection.socket.close(1008, 'Invalid token'); }

      const deviceId = req.headers['x-device-id'] as string || 'unknown';
      const client: WSClient = { userId, ws: connection.socket as any, deviceId };
      if (!clients.has(userId)) clients.set(userId, []);
      clients.get(userId)!.push(client);

      connection.socket.on('close', () => {
        const userClients = clients.get(userId) || [];
        clients.set(userId, userClients.filter(c => c !== client));
      });

      connection.socket.on('message', (data) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.type === 'ping') connection.socket.send(JSON.stringify({ type: 'pong' }));
        } catch {}
      });

      connection.socket.send(JSON.stringify({ type: 'connected', userId, timestamp: new Date().toISOString() }));
    });
  },

  broadcastToUser(userId: string, payload: object) {
    const userClients = clients.get(userId) || [];
    const msg = JSON.stringify(payload);
    userClients.forEach(client => {
      if (client.ws.readyState === 1) client.ws.send(msg);
    });
  },

  broadcastAll(payload: object) {
    const msg = JSON.stringify(payload);
    clients.forEach(userClients => userClients.forEach(c => { if (c.ws.readyState === 1) c.ws.send(msg); }));
  }
};
```

### DB Change Broadcasting

After every successful CREATE/UPDATE/DELETE on events/tasks/reminders in the API routes, call:
```typescript
wsServer.broadcastToUser(userId, {
  type: 'event:created', // or updated/deleted/task:created etc.
  payload: { ...entity }
});
```

This ensures cross-device sync within ~200ms.

---

## SIGNAL

Output: `SA-06: COMPLETE — WebSocket server with auth, user rooms, broadcast, client tracking`

---

---

# SA-07 — WEB FRONTEND AGENT
## Phase 3 | Full React App

You are the **Web Frontend Agent** for ChronoPA v2. You build the complete React web app: calendar views, task manager, check-in dialog, auth flows, settings, PWA manifest, and all UI components. Use React 18, Vite, Tailwind CSS, FullCalendar, Zustand, and Inter font.

---

## CONTEXT LOAD

```bash
cat memory/project-state.md
cat memory/api-contracts.md
cat memory/agent-context-SA-04.md
```

---

## YOUR TASKS

### 1. Scaffold Project
```bash
cd frontend
npm create vite@latest . -- --template react-ts
npm install @fullcalendar/react @fullcalendar/daygrid @fullcalendar/timegrid @fullcalendar/interaction \
  zustand axios date-fns @fontsource/inter react-router-dom \
  @radix-ui/react-dialog @radix-ui/react-select @radix-ui/react-switch \
  lucide-react tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

### 2. Tailwind Config — ChronoPA Design System

```javascript
// tailwind.config.js
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'sans-serif'] },
      colors: {
        primary: { DEFAULT: '#6366F1', 50: '#EEF2FF', 500: '#6366F1', 600: '#4F46E5', 700: '#4338CA' },
        surface: { DEFAULT: '#FFFFFF', dark: '#111827' },
      },
      transitionDuration: { DEFAULT: '250ms' },
      animation: {
        'swipe-complete': 'swipeComplete 300ms ease-out forwards',
        'fade-in': 'fadeIn 250ms ease-out',
        'slide-up': 'slideUp 250ms cubic-bezier(0.34,1.56,0.64,1)',
      },
      keyframes: {
        swipeComplete: { to: { transform: 'translateX(-100%)', opacity: '0' } },
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: { from: { transform: 'translateY(20px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
      }
    }
  }
};
```

### 3. Implement ALL Screens

Create complete implementations (no stubs) for:

**`src/pages/CalendarPage.tsx`**
- FullCalendar with dayGrid/timeGrid plugins
- Month/Week/Day toggle
- Color-coded events (8 colors mapped to Tailwind)
- Click event → EditEventDialog
- Click empty slot → CreateEventDialog
- Event search bar

**`src/pages/TasksPage.tsx`**
- Task list with swipe-to-complete (touch + mouse events)
- Satisfying green checkmark animation on complete
- Priority badge (High=rose, Medium=amber, Low=sky)
- Filter tabs: All / Today / Overdue / By Priority
- Streak counter widget at top
- Completed history section

**`src/pages/TodayPage.tsx`**
- Today's events timeline
- Pending tasks due today
- "Read My Day" button → calls Web Speech API
- Streak display
- Quick-add event/task FAB

**`src/pages/SettingsPage.tsx`**
- Theme color picker (8 colors)
- Dark mode toggle
- Auto-lock minutes slider
- Quiet hours start/end
- TOTP setup flow (QR code display)
- Session manager (list + revoke)
- Push notification toggle

**`src/components/CheckInDialog.tsx`** — THE PA CHECK-IN UI
```tsx
// Full-screen dialog that fires when reminder:fire WS event received
// Shows event/task title
// TTS reads title aloud on mount
// Three action buttons: Done, Snooze, Skip
// If Snooze: shows text input "When? e.g. in 30 minutes"
// Calls /pa/parse-time, confirms via TTS: "Got it. I'll remind you at [time]."
```

**`src/components/EventDialog.tsx`** — Create/Edit event form
**`src/components/TaskItem.tsx`** — Swipeable task row
**`src/pages/LoginPage.tsx`** — Email + password → TOTP or OTP step
**`src/pages/SignupPage.tsx`** — Email + password + OTP verification

### 4. Zustand Store

Create `src/store/index.ts` with slices:
- `authStore`: user, accessToken, refreshToken, isAuthenticated, login/logout actions
- `eventsStore`: events[], fetchRange, createEvent, updateEvent, deleteEvent
- `tasksStore`: tasks[], streak, fetchTasks, completeTask, createTask
- `remindersStore`: activeCheckIn (fires check-in dialog), pendingReminders
- `uiStore`: darkMode, themeColor, currentView ('month'|'week'|'day'), searchQuery

### 5. WebSocket Client

Create `src/lib/ws.ts`:
```typescript
// Connects to /realtime?token=...
// Auto-reconnects on disconnect (exponential backoff)
// Dispatches WS events to Zustand store
// On reminder:fire → sets remindersStore.activeCheckIn
// On event:created/updated/deleted → updates eventsStore
// On task:updated → updates tasksStore
// Shows sync indicator during active operations
```

### 6. PWA Manifest & Service Worker

Create `public/manifest.json` and `src/sw.ts` (Workbox):
- App manifest with all icon sizes
- Background sync for offline mutations
- Web Push notification handler
- Cache strategy: network-first for API, cache-first for assets

---

## SIGNAL

Output: `SA-07: COMPLETE — full React app, 8 pages, all components, Zustand, WS client, PWA, Service Worker`

---

*SA-04 to SA-07 Agent Prompts — ChronoPA v2*
