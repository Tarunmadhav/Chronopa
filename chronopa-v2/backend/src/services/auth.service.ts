import bcrypt from 'bcryptjs';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import { Pool } from 'pg';
import type { PoolClient } from 'pg';
import { db, withUser } from '../db/client';
import { emailService } from './email.service';
import { generateAccessToken, generateRefreshToken, hashToken } from '../utils/jwt';

// OTP brute-force protection tracking
const otpRequestTimestamps = new Map<string, number[]>(); // email -> array of timestamps
const failedVerificationCounts = new Map<string, number>(); // email -> count
const lockoutExpiry = new Map<string, number>(); // email -> lockout expiry timestamp

const MAX_OTP_REQUESTS_PER_HOUR = 5;
const MAX_FAILED_VERIFICATIONS = 5;
const LOCKOUT_DURATION_MINUTES = 15;
const OTP_REQUEST_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export class AuthService {
  // Signup: hash password, create user, send OTP
  async signup(email: string, password: string, name?: string): Promise<{ userId: string }> {
    return withUser('', async (client) => {
      // Check if email already exists
      const { rows } = await client.query('SELECT id FROM users WHERE email = $1', [email]);
      if (rows.length > 0) throw { statusCode: 409, message: 'Email already registered' };
      const passwordHash = await bcrypt.hash(password, 12);
      const { rows: insertRows } = await client.query(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
        [email, passwordHash]
      );
      const userId = insertRows[0].id;
      await this.sendEmailOTP(email, 'signup');
      return { userId };
    });
  }

  // Verify signup OTP
  async verifySignupOTP(email: string, code: string): Promise<void> {
    await db.query('BEGIN');
    try {
      // Get the user id by email (must be unverified)
      const { rows } = await db.query('SELECT id FROM users WHERE email = $1 AND email_verified = FALSE', [email]);
      if (!rows.length) throw { statusCode: 400, message: 'Invalid or expired OTP' };
      const userId = rows[0].id;
      // Set the user_id for RLS (local to transaction)
      await db.query('SELECT set_config(\'app.current_user_id\', $1, true)', [userId]);
      // Now verify the OTP
      await this.consumeOTP(email, code, 'signup');
      // Update the user
      await db.query('UPDATE users SET email_verified = TRUE WHERE email = $1', [email]);
      await db.query('COMMIT');
    } catch (err) {
      await db.query('ROLLBACK');
      throw err;
    }
  }

  // Login step 1: validate credentials
  async loginStep1(email: string, password: string): Promise<{ pendingToken: string; method: '2fa-totp' | '2fa-otp' }> {
    return withUser('', async (client) => {
      const { rows } = await client.query(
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
    });
  }

  // Login step 2a: TOTP verify
  async verifyTOTP(userId: string, code: string, deviceInfo: DeviceInfo): Promise<TokenPair> {
    return withUser(userId, async (client) => {
      const { rows } = await client.query('SELECT totp_secret FROM users WHERE id = $1', [userId]);
      if (!rows[0]?.totp_secret) throw { statusCode: 400, message: 'TOTP not configured' };
      const valid = speakeasy.totp.verify({ secret: rows[0].totp_secret, encoding: 'base32', token: code, window: 1 });
      if (!valid) throw { statusCode: 401, message: 'Invalid TOTP code' };
      return this.createSession(userId, deviceInfo);
    });
  }

  // Login step 2b: Email OTP verify
  async verifyLoginOTP(userId: string, code: string, deviceInfo: DeviceInfo): Promise<TokenPair> {
    return withUser(userId, async (client) => {
      // Get the user's email
      const { rows } = await client.query('SELECT email FROM users WHERE id = $1', [userId]);
      if (!rows.length) throw { statusCode: 404, message: 'User not found' };
      const email = rows[0].email;
      // Consume the OTP for this email and code and purpose='2fa'
      await this.consumeOTP(email, code, '2fa');
      return this.createSession(userId, deviceInfo);
    });
  }

  // Setup TOTP
  async setupTOTP(userId: string): Promise<{ qrCode: string; secret: string }> {
    return withUser(userId, async (client) => {
      const secret = speakeasy.generateSecret({ name: `ChronoPA (${userId})`, length: 20 });
      const qrCode = await QRCode.toDataURL(secret.otpauth_url!);
      // Store encrypted secret (encryption done by SA-12, placeholder here)
      await client.query('UPDATE users SET totp_secret = $1 WHERE id = $2', [secret.base32, userId]);
      return { qrCode, secret: secret.base32 };
    });
  }

  async enableTOTP(userId: string, code: string): Promise<void> {
    return withUser(userId, async (client) => {
      const { rows } = await client.query('SELECT totp_secret FROM users WHERE id = $1', [userId]);
      const valid = speakeasy.totp.verify({ secret: rows[0].totp_secret, encoding: 'base32', token: code, window: 1 });
      if (!valid) throw { statusCode: 401, message: 'Invalid code' };
      await client.query('UPDATE users SET totp_enabled = TRUE WHERE id = $1', [userId]);
    });
  }

  // Refresh tokens
  async refreshTokens(refreshToken: string): Promise<TokenPair> {
    // Note: refresh token validation does not require user context? We need to check the session.
    // We'll use withUser with a dummy userId? Actually, we need to get the userId from the session.
    // We'll do it without withUser first to get the userId, then use withUser to update the session.
    // But we can also do it in a transaction without setting the user_id? We'll set the user_id after we get it.
    return db.query('BEGIN')
      .then(async () => {
        try {
          const tokenHash = hashToken(refreshToken);
          const { rows } = await db.query(
            'SELECT user_id, id FROM sessions WHERE refresh_token_hash = $1 AND revoked = FALSE AND created_at > NOW() - INTERVAL \'7 days\'',
            [tokenHash]
          );
          if (!rows.length) throw { statusCode: 401, message: 'Invalid refresh token' };
          const { user_id, id: sessionId } = rows[0];
          // Update session last_active
          await db.query('UPDATE sessions SET last_active = NOW() WHERE id = $1', [sessionId]);
          // Set the user_id for RLS (for any subsequent queries in this transaction)
          await db.query('SELECT set_config(\'app.current_user_id\', $1, true)', [String(user_id)]);
          const accessToken = generateAccessToken({ sub: user_id, scope: 'full' }, process.env.JWT_EXPIRES_IN || '15m');
          await db.query('COMMIT');
          return { accessToken, refreshToken };
        } catch (err) {
          await db.query('ROLLBACK');
          throw err;
        }
      });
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
    return withUser(userId, async (client) => {
      const accessToken = generateAccessToken({ sub: userId, scope: 'full' }, process.env.JWT_EXPIRES_IN || '15m');
      const refreshToken = generateRefreshToken();
      const tokenHash = hashToken(refreshToken);
      await client.query(
        'INSERT INTO sessions (user_id, refresh_token_hash, device_name, device_type, ip_address, user_agent) VALUES ($1,$2,$3,$4,$5,$6)',
        [userId, tokenHash, deviceInfo.deviceName, deviceInfo.deviceType, deviceInfo.ip, deviceInfo.userAgent]
      );
      return { accessToken, refreshToken };
    });
  }

  private async sendEmailOTP(email: string, purpose: string): Promise<void> {
    // OTP request rate limiting: max 5 requests per hour per email
    const now = Date.now();
    const timestamps = otpRequestTimestamps.get(email) || [];
    const oneHourAgo = now - OTP_REQUEST_WINDOW_MS;
    const validTimestamps = timestamps.filter(t => t > oneHourAgo);
    if (validTimestamps.length >= MAX_OTP_REQUESTS_PER_HOUR) {
      throw { statusCode: 429, message: 'Too many OTP requests. Please try again later.' };
    }
    validTimestamps.push(now);
    otpRequestTimestamps.set(email, validTimestamps);

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    await db.query('DELETE FROM otp_codes WHERE email = $1 AND purpose = $2', [email, purpose]);
    await db.query(
      'INSERT INTO otp_codes (email, code, purpose, expires_at) VALUES ($1, $2, $3, NOW() + INTERVAL \'10 minutes\')',
      [email, code, purpose]
    );
    await emailService.sendOTP(email, code, purpose);
  }

  private async consumeOTP(email: string, code: string, purpose: string): Promise<void> {
    // Check if the email is currently locked out due to too many failed attempts
    const lockoutUntil = lockoutExpiry.get(email);
    if (lockoutUntil && lockoutUntil > Date.now()) {
      const minutesLeft = Math.ceil((lockoutUntil - Date.now()) / 60000);
      throw { statusCode: 429, message: `Account is locked due to too many failed attempts. Try again in ${minutesLeft} minute(s).` };
    }

    // This method expects to be called within a transaction or withUser context where the user_id is set for RLS.
    const { rows } = await db.query(
      'UPDATE otp_codes SET used = TRUE WHERE email = $1 AND code = $2 AND purpose = $3 AND used = FALSE AND expires_at > NOW() RETURNING id',
      [email, code, purpose]
    );
    if (!rows.length) {
      // Increment failed verification count for this email
      const currentCount = failedVerificationCounts.get(email) || 0;
      const newCount = currentCount + 1;
      failedVerificationCounts.set(email, newCount);

      // If we've reached the max failed attempts, lock the account
      if (newCount >= MAX_FAILED_VERIFICATIONS) {
        const lockoutTime = Date.now() + LOCKOUT_DURATION_MINUTES * 60 * 1000;
        lockoutExpiry.set(email, lockoutTime);
      }

      throw { statusCode: 401, message: 'Invalid or expired OTP' };
    }

    // OTP was valid: reset failed attempts and clear any lockout for this email
    failedVerificationCounts.delete(email);
    lockoutExpiry.delete(email);
  }
}

interface TokenPair { accessToken: string; refreshToken: string; }
interface DeviceInfo { deviceName?: string; deviceType?: string; ip?: string; userAgent?: string; }
export const authService = new AuthService();