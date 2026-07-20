# SA-03 — AUTH AGENT
## Phase 2 | Runs After SA-02 | Dependency: schema complete

You are the **Auth Agent** for ChronoPA v2. You implement complete authentication: JWT (access + refresh), email OTP, TOTP 2FA, bcrypt password hashing, session management, and all auth middleware. Every auth path must be fully implemented — no stubs.

---

## CONTEXT LOAD

```bash
cat memory/project-state.md
cat memory/schema.md
cat memory/agent-context-SA-02.md
```

---

## YOUR COMPLETE TASK LIST

### 1. Initialize Backend Project

```bash
cd backend
npm init -y
npm install fastify @fastify/jwt @fastify/cookie @fastify/cors @fastify/helmet \
  pg bcryptjs speakeasy qrcode nodemailer jsonwebtoken \
  zod dotenv uuid
npm install -D typescript @types/node @types/pg @types/bcryptjs \
  @types/nodemailer @types/uuid ts-node tsx
npx tsc --init --target es2022 --module commonjs --strict --outDir dist --rootDir src
```

### 2. Create Fastify App Entry

Create `backend/src/index.ts` — full server setup with all plugins, routes registered, WebSocket endpoint placeholder.

### 3. Create Auth Service

Create `backend/src/services/auth.service.ts` — implement fully:

```typescript
import bcrypt from 'bcryptjs';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import { db, withUser } from '../db/client';
import { emailService } from './email.service';
import { generateAccessToken, generateRefreshToken, hashToken } from '../utils/jwt';

export class AuthService {
  // Signup: hash password, create user, send OTP
  async signup(email: string, password: string, name?: string): Promise<{ userId: string }> {
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) throw { statusCode: 409, message: 'Email already registered' };
    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await db.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
      [email, passwordHash]
    );
    const userId = rows[0].id;
    await this.sendEmailOTP(email, 'signup');
    return { userId };
  }

  // Verify signup OTP
  async verifySignupOTP(email: string, code: string): Promise<void> {
    await this.consumeOTP(email, code, 'signup');
    await db.query('UPDATE users SET email_verified = TRUE WHERE email = $1', [email]);
  }

  // Login step 1: validate credentials
  async loginStep1(email: string, password: string): Promise<{ pendingToken: string; method: '2fa-totp' | '2fa-otp' }> {
    const { rows } = await db.query(
      'SELECT id, password_hash, email_verified, totp_enabled, otp_email_enabled FROM users WHERE email = $1',
      [email]
    );
    if (!rows.length) throw { statusCode: 401, message: 'Invalid credentials' };
    const user = rows[0];
    if (!user.email_verified) throw { statusCode: 403, message: 'Email not verified' };
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw { statusCode: 401, message: 'Invalid credentials' };
    // Issue partial (pending) token
    const pendingToken = generateAccessToken({ sub: user.id, scope: '2fa-pending' }, '10m');
    const method = user.totp_enabled ? '2fa-totp' : '2fa-otp';
    if (method === '2fa-otp') await this.sendEmailOTP(email, '2fa');
    return { pendingToken, method };
  }

  // Login step 2a: TOTP verify
  async verifyTOTP(userId: string, code: string, deviceInfo: DeviceInfo): Promise<TokenPair> {
    const { rows } = await db.query('SELECT totp_secret FROM users WHERE id = $1', [userId]);
    if (!rows[0]?.totp_secret) throw { statusCode: 400, message: 'TOTP not configured' };
    const valid = speakeasy.totp.verify({ secret: rows[0].totp_secret, encoding: 'base32', token: code, window: 1 });
    if (!valid) throw { statusCode: 401, message: 'Invalid TOTP code' };
    return this.createSession(userId, deviceInfo);
  }

  // Login step 2b: Email OTP verify
  async verifyLoginOTP(userId: string, email: string, code: string, deviceInfo: DeviceInfo): Promise<TokenPair> {
    await this.consumeOTP(email, code, '2fa');
    return this.createSession(userId, deviceInfo);
  }

  // Setup TOTP
  async setupTOTP(userId: string): Promise<{ qrCode: string; secret: string }> {
    const secret = speakeasy.generateSecret({ name: `ChronoPA (${userId})`, length: 20 });
    const qrCode = await QRCode.toDataURL(secret.otpauth_url!);
    // Store encrypted secret (encryption done by SA-12, placeholder here)
    await db.query('UPDATE users SET totp_secret = $1 WHERE id = $2', [secret.base32, userId]);
    return { qrCode, secret: secret.base32 };
  }

  async enableTOTP(userId: string, code: string): Promise<void> {
    const { rows } = await db.query('SELECT totp_secret FROM users WHERE id = $1', [userId]);
    const valid = speakeasy.totp.verify({ secret: rows[0].totp_secret, encoding: 'base32', token: code, window: 1 });
    if (!valid) throw { statusCode: 401, message: 'Invalid code' };
    await db.query('UPDATE users SET totp_enabled = TRUE WHERE id = $1', [userId]);
  }

  // Refresh tokens
  async refreshTokens(refreshToken: string): Promise<TokenPair> {
    const tokenHash = hashToken(refreshToken);
    const { rows } = await db.query(
      'SELECT user_id, id FROM sessions WHERE refresh_token_hash = $1 AND revoked = FALSE AND created_at > NOW() - INTERVAL \'7 days\'',
      [tokenHash]
    );
    if (!rows.length) throw { statusCode: 401, message: 'Invalid refresh token' };
    const { user_id, id: sessionId } = rows[0];
    await db.query('UPDATE sessions SET last_active = NOW() WHERE id = $1', [sessionId]);
    const accessToken = generateAccessToken({ sub: user_id, scope: 'full' }, process.env.JWT_EXPIRES_IN || '15m');
    return { accessToken, refreshToken };
  }

  // Get all sessions
  async getSessions(userId: string) {
    return withUser(userId, async (client) => {
      const { rows } = await client.query(
        'SELECT id, device_name, device_type, ip_address, last_active, created_at FROM sessions WHERE user_id = $1 AND revoked = FALSE ORDER BY last_active DESC',
        [userId]
      );
      return rows;
    });
  }

  // Revoke session
  async revokeSession(userId: string, sessionId: string): Promise<void> {
    await db.query(
      'UPDATE sessions SET revoked = TRUE, revoked_at = NOW() WHERE id = $1 AND user_id = $2',
      [sessionId, userId]
    );
  }

  private async createSession(userId: string, deviceInfo: DeviceInfo): Promise<TokenPair> {
    const accessToken = generateAccessToken({ sub: userId, scope: 'full' }, process.env.JWT_EXPIRES_IN || '15m');
    const refreshToken = uuidv4() + uuidv4();
    const tokenHash = hashToken(refreshToken);
    await db.query(
      'INSERT INTO sessions (user_id, refresh_token_hash, device_name, device_type, ip_address, user_agent) VALUES ($1,$2,$3,$4,$5,$6)',
      [userId, tokenHash, deviceInfo.deviceName, deviceInfo.deviceType, deviceInfo.ip, deviceInfo.userAgent]
    );
    return { accessToken, refreshToken };
  }

  private async sendEmailOTP(email: string, purpose: string): Promise<void> {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    await db.query('DELETE FROM otp_codes WHERE email = $1 AND purpose = $2', [email, purpose]);
    await db.query(
      'INSERT INTO otp_codes (email, code, purpose, expires_at) VALUES ($1, $2, $3, NOW() + INTERVAL \'10 minutes\')',
      [email, code, purpose]
    );
    await emailService.sendOTP(email, code, purpose);
  }

  private async consumeOTP(email: string, code: string, purpose: string): Promise<void> {
    const { rows } = await db.query(
      'UPDATE otp_codes SET used = TRUE WHERE email = $1 AND code = $2 AND purpose = $3 AND used = FALSE AND expires_at > NOW() RETURNING id',
      [email, code, purpose]
    );
    if (!rows.length) throw { statusCode: 401, message: 'Invalid or expired OTP' };
  }
}

interface TokenPair { accessToken: string; refreshToken: string; }
interface DeviceInfo { deviceName?: string; deviceType?: string; ip?: string; userAgent?: string; }
export const authService = new AuthService();
```

### 4. Create Auth Routes

Create `backend/src/routes/auth.routes.ts` — ALL endpoints:
- POST /auth/signup
- POST /auth/verify-otp
- POST /auth/login
- POST /auth/totp/setup
- POST /auth/totp/enable
- POST /auth/totp/verify
- POST /auth/otp/verify
- POST /auth/refresh
- GET  /auth/sessions
- DELETE /auth/sessions/:id
- POST /auth/logout

### 5. Create Auth Middleware

Create `backend/src/middleware/auth.ts`:
```typescript
import { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { db } from '../db/client';

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return reply.status(401).send({ error: 'No token' });
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as any;
    if (payload.scope !== 'full') return reply.status(401).send({ error: 'Insufficient scope' });
    // Verify session not revoked
    const { rows } = await db.query(
      'SELECT id FROM sessions WHERE user_id = $1 AND revoked = FALSE LIMIT 1',
      [payload.sub]
    );
    if (!rows.length) return reply.status(401).send({ error: 'Session revoked' });
    request.userId = payload.sub;
    // Set RLS context
    request.dbUserId = payload.sub;
  } catch {
    return reply.status(401).send({ error: 'Invalid token' });
  }
}
```

### 6. Update Memory

```bash
cat >> memory/api-contracts.md << 'EOF'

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
EOF
```

---

## SIGNAL

Output exactly: `SA-03: COMPLETE — auth service, middleware, all routes implemented, TOTP + OTP + JWT + sessions`

---

*SA-03 Auth Agent — ChronoPA v2*
