import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import rateLimit from './plugins/rateLimit';
import { db } from './db/client';

// Import workers to ensure they are started
import './queue/index';
import './queue/workers/reminder.worker';
import './queue/workers/renotify.worker';
import './queue/workers/push.worker';
import { wsServer } from './realtime/server';

const server = Fastify({
  logger: true
});

// Register plugins
await server.register(rateLimit);
server.register(cors, {
  origin: [process.env.FRONTEND_URL!],
  credentials: true,
  methods: ['GET','POST','PATCH','DELETE','OPTIONS'],
});
server.register(helmet, {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", 'wss:', 'https://api.anthropic.com'],
    }
  }
});
server.register(cookie);
server.register(jwt, {
  secret: process.env.JWT_SECRET || 'fallback-secret-for-dev'
});

// Health check endpoint
import { healthRoutes } from './routes/health.routes';
server.register(healthRoutes, { prefix: '/api/v1' });

// Register auth routes with prefix
import { authRoutes } from './routes/auth.routes';
server.register(authRoutes, { prefix: '/api/v1' });

// Import other feature routes
import { eventRoutes } from './routes/events.routes';
import { taskRoutes } from './routes/tasks.routes';
import { reminderRoutes } from './routes/reminders.routes';
import { paRoutes } from './routes/pa.routes';
import { adminRoutes } from './routes/admin.routes';

// Register feature routes with prefix
server.register(eventRoutes, { prefix: '/api/v1' });
server.register(taskRoutes, { prefix: '/api/v1' });
server.register(reminderRoutes, { prefix: '/api/v1' });
server.register(paRoutes, { prefix: '/api/v1' });
server.register(adminRoutes, { prefix: '/api/v1' });

// Register WebSocket server
wsServer.register(server);

// Start server
const start = async () => {
  try {
    // Test database connection
    await db.query('SELECT 1');
    await server.listen({
      port: parseInt(process.env.PORT || '3000'),
      host: '0.0.0.0'
    });
    console.log(`Server listening on ${server.server.address()}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();