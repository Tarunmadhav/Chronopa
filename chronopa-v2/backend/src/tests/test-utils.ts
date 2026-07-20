// Set test environment variables
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret';
process.env.ENCRYPTION_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.ANTHROPIC_API_KEY = 'test-anthropic-key';
process.env.FCM_SERVER_KEY = 'test-fcm-key';
process.env.SMTP_USER = 'test@example.com';
process.env.SMTP_PASS = 'test-pass';
process.env.DATABASE_URL = 'postgres://chrono:password123@localhost:5432/chronopa';

import Fastify from 'fastify';
import rateLimit from '../plugins/rateLimit';

/**
 * Creates a test Fastify instance with common plugins
 */
export function createTestFastify() {
  const app = Fastify({
    logger: false
  });

  app.register(rateLimit);
  app.register(require('@fastify/cors'), {
    origin: '*',
    credentials: true,
  });
  app.register(require('@fastify/helmet'));
  app.register(require('@fastify/cookie'));
  app.register(require('@fastify/jwt'), {
    secret: process.env.JWT_SECRET || 'test-secret'
  });

  return app;
}

/**
 * Registers auth routes on a Fastify instance
 */
export async function registerAuthRoutes(app: ReturnType<typeof createTestFastify>) {
  const { authRoutes } = await import('../routes/auth.routes');
  await app.register(authRoutes, { prefix: '/api/v1' });
}

/**
 * Registers event routes on a Fastify instance
 */
export async function registerEventRoutes(app: ReturnType<typeof createTestFastify>) {
  const { eventRoutes } = await import('../routes/events.routes');
  await app.register(eventRoutes, { prefix: '/api/v1' });
}

/**
 * Registers task routes on a Fastify instance
 */
export async function registerTaskRoutes(app: ReturnType<typeof createTestFastify>) {
  const { taskRoutes } = await import('../routes/tasks.routes');
  await app.register(taskRoutes, { prefix: '/api/v1' });
}

/**
 * Registers reminder routes on a Fastify instance
 */
export async function registerReminderRoutes(app: ReturnType<typeof createTestFastify>) {
  const { reminderRoutes } = await import('../routes/reminders.routes');
  await app.register(reminderRoutes, { prefix: '/api/v1' });
}

/**
 * Registers PA routes on a Fastify instance
 */
export async function registerPaRoutes(app: ReturnType<typeof createTestFastify>) {
  const { paRoutes } = await import('../routes/pa.routes');
  await app.register(paRoutes, { prefix: '/api/v1' });
}

/**
 * Registers health routes on a Fastify instance
 */
export async function registerHealthRoutes(app: ReturnType<typeof createTestFastify>) {
  const { healthRoutes } = await import('../routes/health.routes');
  await app.register(healthRoutes, { prefix: '/api/v1' });
}