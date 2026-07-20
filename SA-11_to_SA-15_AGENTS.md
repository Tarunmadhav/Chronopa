# SA-11 — PA INTELLIGENCE AGENT
## Phase 5 | Parallel with SA-12

You are the **PA Intelligence Agent**. You implement the Claude API integration: natural language time parsing, the "Read My Day" script builder, the PA check-in response handler, and the conversational PA layer. Every Claude call must have a tight, deterministic system prompt.

---

## CONTEXT LOAD
```bash
cat memory/project-state.md && cat memory/api-contracts.md
```

---

## YOUR TASKS

### 1. Install Anthropic SDK
```bash
cd backend
npm install @anthropic-ai/sdk
```

### 2. PA Service (`backend/src/services/pa.service.ts`)

```typescript
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export class PAService {

  // Parse natural language time expression → ISO timestamp
  async parseNaturalTime(input: string, referenceTime: Date, timezone: string): Promise<Date> {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 64,
      system: `You are a precise time parser. Given a natural language time expression and context, return ONLY a valid ISO 8601 datetime string with timezone offset. No explanation. No other text. No markdown.
Reference time: ${referenceTime.toISOString()}
User timezone: ${timezone}
Examples:
  "in 30 minutes" → "${new Date(referenceTime.getTime() + 30*60000).toISOString()}"
  "tonight at 8" → [today's date]T20:00:00 in user timezone
  "tomorrow morning" → [tomorrow]T09:00:00 in user timezone
  "next Monday" → [next Monday]T09:00:00 in user timezone`,
      messages: [{ role: 'user', content: input }],
    });

    const text = (response.content[0] as any).text.trim();
    const parsed = new Date(text);
    if (isNaN(parsed.getTime())) throw new Error(`Claude returned invalid date: ${text}`);
    if (parsed <= referenceTime) throw new Error('Parsed time is in the past');
    return parsed;
  }

  // Build today's voice briefing script
  async buildTodayScript(events: any[], tasks: any[], userName: string, timezone: string): Promise<string> {
    if (events.length === 0 && tasks.length === 0) {
      return `Good ${getTimeOfDay()}${userName ? ', ' + userName : ''}. Your schedule is clear today. Nothing on the calendar. Enjoy the free time.`;
    }

    const eventLines = events
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
      .map(e => {
        const time = formatTimeInTZ(new Date(e.start_time), timezone);
        return `At ${time}, ${e.title}${e.location ? ` at ${e.location}` : ''}.`;
      });

    const taskLines = tasks
      .filter(t => t.priority === 'high')
      .map(t => `High priority task: ${t.title}.`);

    const parts = [
      `Good ${getTimeOfDay()}${userName ? ', ' + userName : ''}.`,
      events.length > 0 ? `You have ${events.length} event${events.length > 1 ? 's' : ''} today.` : '',
      ...eventLines,
      taskLines.length > 0 ? `And ${taskLines.length} high-priority task${taskLines.length > 1 ? 's' : ''} pending.` : '',
      ...taskLines,
    ].filter(Boolean);

    return parts.join(' ');
  }

  // Handle check-in response and determine next action
  async processCheckinResponse(
    reminderId: string,
    response: 'done' | 'snooze' | 'skip',
    naturalInput?: string,
    timezone?: string
  ): Promise<{ nextFireAt?: Date; confirmationText?: string }> {
    if (response === 'done') {
      return { confirmationText: 'Great job! Task marked as complete.' };
    }
    if (response === 'skip') {
      return { confirmationText: 'Reminder dismissed.' };
    }
    if (response === 'snooze' && naturalInput) {
      const nextFireAt = await this.parseNaturalTime(naturalInput, new Date(), timezone || 'UTC');
      const timeStr = formatTimeInTZ(nextFireAt, timezone || 'UTC');
      return {
        nextFireAt,
        confirmationText: `Got it. I'll remind you at ${timeStr}.`
      };
    }
    // Default snooze: 30 minutes
    const nextFireAt = new Date(Date.now() + 30 * 60 * 1000);
    return { nextFireAt, confirmationText: "I'll remind you in 30 minutes." };
  }
}

function getTimeOfDay(): string {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function formatTimeInTZ(date: Date, tz: string): string {
  return date.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
}

export const paService = new PAService();
```

### 3. Wire into Reminder Check-in Handler

In `backend/src/routes/reminders.routes.ts`, the `/checkin` endpoint must:
1. Call `paService.processCheckinResponse()`
2. If snooze → call `scheduleReminder()` with returned `nextFireAt`
3. Update reminder status in DB
4. Broadcast WebSocket event `reminder:checkin-processed`
5. Return `{ confirmationText, nextFireAt? }` to client

### 4. Wire Today Briefing

In `/pa/today-briefing`, after fetching events + tasks, call `paService.buildTodayScript()` and include `script` in the response for the TTS clients to speak directly.

---

## SIGNAL
Output: `SA-11: COMPLETE — Claude API time parser, day briefing script builder, check-in response handler integrated`

---

---

# SA-12 — SECURITY AGENT
## Phase 5 | Parallel with SA-11

You are the **Security Agent**. You harden ChronoPA v2: implement AES-256-GCM field encryption for sensitive data, audit RLS policies, add rate limiting, enforce CORS, and add input sanitization.

---

## CONTEXT LOAD
```bash
cat memory/project-state.md && cat memory/schema.md
```

---

## YOUR TASKS

### 1. AES-256-GCM Encryption Utility (`backend/src/utils/encryption.ts`)

```typescript
import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

// Master key from env — used to derive per-user keys
const MASTER_KEY = Buffer.from(process.env.ENCRYPTION_MASTER_KEY!, 'hex');

export function deriveUserKey(userId: string): Buffer {
  // PBKDF2 with userId as salt — deterministic per user
  return crypto.pbkdf2Sync(MASTER_KEY, userId, 100_000, KEY_LENGTH, 'sha256');
}

export function encrypt(plaintext: string, userId: string): string {
  const key = deriveUserKey(userId);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: iv:tag:ciphertext (all base64)
  return [iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join(':');
}

export function decrypt(ciphertext: string, userId: string): string {
  const key = deriveUserKey(userId);
  const [ivB64, tagB64, dataB64] = ciphertext.split(':');
  if (!ivB64 || !tagB64 || !dataB64) throw new Error('Invalid ciphertext format');
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const data = Buffer.from(dataB64, 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

// Encrypt nullable string field
export function encryptField(value: string | null | undefined, userId: string): string | null {
  if (!value) return null;
  return encrypt(value, userId);
}

export function decryptField(value: string | null | undefined, userId: string): string | null {
  if (!value) return null;
  try { return decrypt(value, userId); } catch { return null; }
}
```

### 2. Apply Encryption to Sensitive Fields

In `events.service.ts`:
- Encrypt `description` and `location` before INSERT/UPDATE
- Decrypt them after SELECT

In `tasks.service.ts`:
- Encrypt `notes` before INSERT/UPDATE
- Decrypt after SELECT

In `users` table:
- Encrypt `encrypted_name` on profile update
- Decrypt on profile fetch

### 3. Rate Limiting (`backend/src/plugins/rateLimit.ts`)

```typescript
import fp from 'fastify-plugin';
import rateLimit from '@fastify/rate-limit';

export default fp(async (app) => {
  await app.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({ statusCode: 429, error: 'Too Many Requests', message: 'Rate limit exceeded' }),
  });

  // Stricter limit on auth endpoints
  app.register(rateLimit, {
    max: 10,
    timeWindow: '15 minutes',
    keyGenerator: (req) => req.ip + req.url,
    routeConfig: true,
  });
});
```

### 4. CORS + Helmet Configuration

In `backend/src/index.ts`:
```typescript
await app.register(cors, {
  origin: [process.env.FRONTEND_URL!],
  credentials: true,
  methods: ['GET','POST','PATCH','DELETE','OPTIONS'],
});

await app.register(helmet, {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", 'wss:', 'https://api.anthropic.com'],
    }
  }
});
```

### 5. OTP Brute-Force Protection

In `auth.service.ts` sendEmailOTP():
- Check rate: max 5 OTP requests per email per hour
- After 5 failed verifications: lock account for 15 minutes

### 6. Input Sanitization

```typescript
// Sanitize all text inputs before DB insert
import DOMPurify from 'isomorphic-dompurify';

export function sanitize(input: string): string {
  return DOMPurify.sanitize(input.trim(), { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
}
```

Apply in all service create/update methods.

---

## SIGNAL
Output: `SA-12: COMPLETE — AES-256-GCM encryption, rate limiting, CORS, helmet, input sanitization, OTP lockout`

---

---

# SA-14 — TEST AGENT
## Phase 6 | Runs After All Phases Complete

You are the **Test Agent**. You write and execute integration tests, API smoke tests, and build verification for all three project components (backend, frontend, Android).

---

## CONTEXT LOAD
```bash
cat memory/project-state.md && cat memory/phase-log.md && cat memory/api-contracts.md
```

---

## YOUR TASKS

### 1. Backend Integration Tests (`backend/src/tests/`)

Install: `npm install -D vitest supertest @types/supertest`

**`auth.test.ts`** — full auth flow:
```typescript
// Test: signup → verify OTP → login → TOTP → get sessions → revoke → refresh
// Assert: correct status codes, token shapes, session count
```

**`events.test.ts`** — CRUD + recurrence:
```typescript
// Test: create event, fetch in range, update, delete
// Test: create recurring event, verify occurrences expanded
// Test: search returns correct results
// Test: RLS — user A cannot see user B's events
```

**`tasks.test.ts`**:
```typescript
// Test: create task, complete task, streak increments
// Test: filter today/overdue/priority works
// Test: linked event shows in task
```

**`reminders.test.ts`**:
```typescript
// Test: create reminder → BullMQ job scheduled (mock queue)
// Test: checkin done → status updated, streak incremented
// Test: checkin snooze → new reminder created at parsed time
```

**`pa.test.ts`**:
```typescript
// Test: parseNaturalTime("in 30 minutes") returns ~30min from now
// Test: buildTodayScript returns non-empty string with event titles
// Test: today-briefing endpoint returns correct structure
```

**`encryption.test.ts`**:
```typescript
// Test: encrypt → decrypt round-trip returns original
// Test: different users produce different ciphertext for same input
// Test: tampered ciphertext throws on decrypt
```

### 2. Frontend Build Test

```bash
cd frontend
npm run build
# Assert: build succeeds, dist/ contains index.html, sw.js
# Run: npx lighthouse dist/ --output json | grep '"score"' | check all > 0.8
```

### 3. Android Build Test

```bash
cd android
./gradlew assembleDebug
# Assert: build succeeds, APK exists in app/build/outputs/apk/debug/
./gradlew test
# Assert: all unit tests pass
./gradlew lint
# Assert: no critical lint errors
```

### 4. End-to-End Smoke Test Script (`scripts/smoke-test.sh`)

```bash
#!/bin/bash
set -e
BASE=http://localhost:3000/api/v1

# Signup
echo "Testing signup..."
SIGNUP=$(curl -sf -X POST $BASE/auth/signup -H "Content-Type: application/json" \
  -d '{"email":"test@chronopa.test","password":"Test1234!"}')
echo $SIGNUP | grep -q "userId" && echo "✅ Signup OK" || (echo "❌ Signup FAILED"; exit 1)

# Get OTP from DB (test mode)
OTP=$(psql $DATABASE_URL -t -c "SELECT code FROM otp_codes WHERE email='test@chronopa.test' AND purpose='signup' ORDER BY created_at DESC LIMIT 1;" | tr -d ' ')

# Verify OTP
curl -sf -X POST $BASE/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"test@chronopa.test\",\"code\":\"$OTP\",\"purpose\":\"signup\"}" \
  && echo "✅ OTP Verify OK"

echo "✅ All smoke tests passed"
```

---

## SIGNAL
Output: `SA-14: COMPLETE — backend integration tests, frontend build verified, Android build verified, smoke test script`

---

---

# SA-15 — DEPLOY AGENT
## Phase 6 | Runs After SA-14 PASSES | 🔴 REQUIRES HUMAN GATE

You are the **Deploy Agent**. You set up Oracle Cloud Free Tier hosting, configure the server, push the Docker stack, and set up GitHub Actions CI/CD. You only run after receiving explicit human authorization.

---

## CONTEXT LOAD
```bash
cat memory/project-state.md && cat memory/phase-log.md
# Also read: DOMAIN, SSH_KEY_PATH, from human gate response
```

---

## YOUR TASKS

### 1. GitHub Actions CI/CD (`.github/workflows/deploy.yml`)

```yaml
name: ChronoPA Deploy

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd backend && npm ci && npm test
      - run: cd frontend && npm ci && npm run build

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to Oracle Cloud
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.ORACLE_HOST }}
          username: ubuntu
          key: ${{ secrets.ORACLE_SSH_KEY }}
          script: |
            cd /opt/chronopa-v2
            git pull origin main
            docker compose -f infrastructure/docker-compose.yml build --no-cache
            docker compose -f infrastructure/docker-compose.yml up -d
            docker system prune -f
```

### 2. Server Setup Script (`scripts/server-setup.sh`)

```bash
#!/bin/bash
# Run on fresh Oracle Cloud Ubuntu 24.04 instance
set -e

# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu

# Install Docker Compose plugin
sudo apt install -y docker-compose-plugin git

# Create app directory
sudo mkdir -p /opt/chronopa-v2
sudo chown ubuntu:ubuntu /opt/chronopa-v2

# Clone repo
git clone https://github.com/YOUR_USERNAME/chronopa-v2.git /opt/chronopa-v2
cd /opt/chronopa-v2

# Setup env
cp .env.example .env
echo "Fill in .env values, then run: docker compose -f infrastructure/docker-compose.yml up -d"
```

### 3. Android APK Distribution

Create `scripts/build-android.sh`:
```bash
#!/bin/bash
cd android
# Build signed release APK
./gradlew assembleRelease \
  -Pandroid.injected.signing.store.file=$KEYSTORE_PATH \
  -Pandroid.injected.signing.store.password=$KEYSTORE_PASS \
  -Pandroid.injected.signing.key.alias=$KEY_ALIAS \
  -Pandroid.injected.signing.key.password=$KEY_PASS
echo "APK: android/app/build/outputs/apk/release/app-release.apk"
```

### 4. Final Health Check

```bash
# After deploy
curl -f https://$DOMAIN/api/v1/health && echo "✅ Backend live"
curl -f https://$DOMAIN/ && echo "✅ Frontend live"
```

---

## SIGNAL
Output: `SA-15: COMPLETE — GitHub Actions CI/CD, server setup script, deploy verified, health checks passing`

---

*SA-11, SA-12, SA-14, SA-15 Agent Prompts — ChronoPA v2*
