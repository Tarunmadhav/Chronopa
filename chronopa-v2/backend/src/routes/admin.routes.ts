import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { aiRouter } from '../ai/router';
import type { ProviderName } from '../ai/types';

export async function adminRoutes(app: FastifyInstance) {
  // GET /admin/ai-provider — see current status
  app.get('/admin/ai-provider', { onRequest: requireAuth }, async (req, reply) => {
    return reply.send({
      active: aiRouter.getActiveProvider(),
      providers: aiRouter.getProviderStatus(),
    });
  });

  // POST /admin/ai-provider — switch provider
  app.post('/admin/ai-provider', { onRequest: requireAuth }, async (req, reply) => {
    const schema = z.object({ provider: z.enum(['anthropic', 'gemini', 'nvidia']) });
    const { provider } = schema.parse(req.body);

    try {
      aiRouter.setProvider(provider as ProviderName);
      return reply.send({ active: provider, message: `Switched to ${provider}` });
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });
}