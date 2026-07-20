import type { FastifyRequest, FastifyReply, DoneFuncWithErrOrRes } from 'fastify';
import jwt from 'jsonwebtoken';
import { db } from '../db/client';

declare module 'fastify' {
  interface FastifyRequest {
    userId?: string;
  }
}

/**
 * Middleware to verify JWT token and attach userId to request.
 * For 2FA pending routes, use requirePendingAuth.
 */
export function requireAuth(request: FastifyRequest, reply: FastifyReply, done: DoneFuncWithErrOrRes) {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return done(new Error('No token'));
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as any;
    if (payload.scope !== 'full') {
      return done(new Error('Insufficient scope'));
    }
    // Verify session not revoked
    db.query(
      'SELECT id FROM sessions WHERE user_id = $1 AND revoked = FALSE LIMIT 1',
      [payload.sub],
      (err, res) => {
        if (err) {
          return done(err);
        }
        if (!res.rows.length) {
          return done(new Error('Session revoked'));
        }
        request.userId = payload.sub;
        // Set RLS context for Postgres via the connection-specific GUC.
        // We'll set it per query in the db client, but we can also set it here for the connection
        // if we were using a single connection per request. However we use connection pooling,
        // so we rely on the db client to set it per query.
        done();
      }
    );
  } catch (err) {
    return done(new Error('Invalid token'));
  }
}

/**
 * Middleware for verifying 2FA pending token (scope: '2fa-pending').
 */
export function requirePendingAuth(request: FastifyRequest, reply: FastifyReply, done: DoneFuncWithErrOrRes) {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return done(new Error('No token'));
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as any;
    if (payload.scope !== '2fa-pending') {
      return done(new Error('Invalid scope for 2fa'));
    }
    // For pending token, we don't check session revocation (it's short-lived).
    request.userId = payload.sub;
    done();
  } catch (err) {
    return done(new Error('Invalid token'));
  }
}