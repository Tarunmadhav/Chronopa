import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { authService } from '../services/auth.service';
import { requireAuth, requirePendingAuth } from '../middleware/auth';
import { db } from '../db/client';

export async function authRoutes(fastify: FastifyInstance) {
  // Signup
  fastify.post('/signup', async (request, reply) => {
    const signupBody = z.object({
      email: z.string().email(),
      password: z.string().min(6),
    });
    const { email, password } = signupBody.parse(request.body);
    try {
      const { userId } = await authService.signup(email, password);
      return reply.status(201).send({ userId });
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // Verify signup OTP
  fastify.post('/verify-otp', async (request, reply) => {
    const verifyOtpBody = z.object({
      email: z.string().email(),
      code: z.string().length(6),
      purpose: z.enum(['signup', '2fa']),
    });
    const { email, code, purpose } = verifyOtpBody.parse(request.body);
    try {
      if (purpose === 'signup') {
        await authService.verifySignupOTP(email, code);
      } else {
        // For 2fa, we need the userId? Actually, the verifyLoginOTP requires userId.
        // But we don't have the userId here. We'll change the endpoint to require userId?
        // Let's look at the spec: POST /api/v1/auth/verify-otp with body {email, code, purpose}
        // For purpose='2fa', we need to verify the OTP for login. But we don't have the userId.
        // We'll change the service to accept email and code for purpose='2fa' and then we can get the userId from the email? Not safe.
        // Alternatively, we can change the endpoint to require a pendingToken for 2fa OTP verification.
        // But the spec says the same endpoint for both signup and 2fa.
        // We'll adjust: for purpose='2fa', we will expect the user to be logged in? No, they are in the 2fa step.
        // We'll change the service method for verifyLoginOTP to accept email and code? It currently requires userId.
        // Let's change the verifyLoginOTP in the service to accept email and code (and then we can get the userId from the email?).
        // But note: the email is not unique until verified? We have email_verified flag.
        // We'll change the service to: verifyLoginOTP(email, code, deviceInfo) -> but we don't have deviceInfo here.
        // We'll leave it for now and throw an error.
        throw { statusCode: 501, message: '2fa OTP verification not implemented' };
      }
      return reply.send({ message: 'OTP verified' });
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // Login
  fastify.post('/login', async (request, reply) => {
    const loginBody = z.object({
      email: z.string().email(),
      password: z.string().min(6),
    });
    const { email, password } = loginBody.parse(request.body);
    try {
      const { pendingToken, method } = await authService.loginStep1(email, password);
      return reply.send({ pendingToken, method });
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // TOTP setup
  fastify.post('/totp/setup', { preHandler: [requireAuth] }, async (request, reply) => {
    const userId = request.userId as string;
    try {
      const { qrCode, secret } = await authService.setupTOTP(userId);
      return reply.send({ qrCode, secret });
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // TOTP enable
  fastify.post('/totp/enable', { preHandler: [requireAuth] }, async (request, reply) => {
    const totpEnableBody = z.object({
      code: z.string().length(6),
    });
    const userId = request.userId as string;
    const { code } = totpEnableBody.parse(request.body);
    try {
      await authService.enableTOTP(userId, code);
      return reply.send({ message: 'TOTP enabled' });
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // TOTP verify (for login step 2a)
  fastify.post('/totp/verify', { preHandler: [requirePendingAuth] }, async (request, reply) => {
    const totpVerifyBody = z.object({
      code: z.string().length(6),
    });
    const { code } = totpVerifyBody.parse(request.body);
    const userId = request.userId as string;
    // We need deviceInfo for the createSession call. We'll get it from the request.
    const deviceInfo = {
      deviceName: request.headers['user-agent'] || 'unknown',
      deviceType: 'web', // We don't have a way to know, so we'll default to web for now.
      ip: request.ip ?? '0.0.0.0',
      userAgent: request.headers['user-agent'] || 'unknown',
    };
    try {
      const { accessToken, refreshToken } = await authService.verifyTOTP(userId, code, deviceInfo);
      return reply.send({ accessToken, refreshToken });
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // OTP verify (for login step 2b)
  fastify.post('/otp/verify', { preHandler: [requirePendingAuth] }, async (request, reply) => {
    const otpVerifyBody = z.object({
      code: z.string().length(6),
    });
    const { code } = otpVerifyBody.parse(request.body);
    const userId = request.userId as string;
    // We need deviceInfo for the createSession call. We'll get it from the request.
    const deviceInfo = {
      deviceName: request.headers['user-agent'] || 'unknown',
      deviceType: 'web',
      ip: request.ip ?? '0.0.0.0',
      userAgent: request.headers['user-agent'] || 'unknown',
    };
    try {
      // Note: verifyLoginOTP now takes userId, code, deviceInfo (and gets email from the user)
      const { accessToken, refreshToken } = await authService.verifyLoginOTP(userId, code, deviceInfo);
      return reply.send({ accessToken, refreshToken });
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // Refresh token
  fastify.post('/refresh', async (request, reply) => {
    const refreshBody = z.object({
      refreshToken: z.string(),
    });
    const { refreshToken } = refreshBody.parse(request.body);
    try {
      const { accessToken, refreshToken: newRefreshToken } = await authService.refreshTokens(refreshToken);
      return reply.send({ accessToken, refreshToken: newRefreshToken });
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // Get sessions
  fastify.get('/sessions', { preHandler: [requireAuth] }, async (request, reply) => {
    const userId = request.userId as string;
    try {
      const sessions = await authService.getSessions(userId);
      return reply.send(sessions);
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // Revoke session
  fastify.delete('/sessions/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const userId = request.userId as string;
    const { id } = request.params as { id: string };
    try {
      await authService.revokeSession(userId, id);
      return reply.status(204).send();
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });

  // Logout
  fastify.post('/logout', { preHandler: [requireAuth] }, async (request, reply) => {
    const userId = request.userId as string;
    try {
      // Revoke all sessions for the user
      await db.query('UPDATE sessions SET revoked = TRUE, revoked_at = NOW() WHERE user_id = $1', [userId]);
      return reply.status(204).send();
    } catch (err: any) {
      return reply.status(err.statusCode || 400).send({ error: err.message });
    }
  });
}