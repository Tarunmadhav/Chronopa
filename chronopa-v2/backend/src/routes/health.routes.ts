import type { FastifyInstance } from 'fastify';
import { db } from '../db/client';

export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', async (req, reply) => {
    try {
      await db.query('SELECT 1');
      return reply.send({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        services: { database: 'ok', api: 'ok' }
      });
    } catch {
      return reply.status(503).send({ status: 'error', database: 'unreachable' });
    }
  });
}