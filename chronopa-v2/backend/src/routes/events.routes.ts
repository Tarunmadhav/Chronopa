import type { FastifyInstance } from 'fastify';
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
  // GET /events?from=&to=&view=month|week|day
  app.get('/events', { preHandler: [requireAuth] }, async (req, reply) => {
    const { from, to } = req.query as any;
    const events = await eventsService.getRange(req.userId!, new Date(from), new Date(to));
    return reply.send(events);
  });

  // POST /events
  app.post('/events', { preHandler: [requireAuth] }, async (req, reply) => {
    const data = CreateEventSchema.parse(req.body);
    const event = await eventsService.create(req.userId!, data);
    return reply.status(201).send(event);
  });

  // PATCH /events/:id
  app.patch('/events/:id', { preHandler: [requireAuth] }, async (req, reply) => {
    const data = CreateEventSchema.partial().parse(req.body);
    const { updateMode } = req.query as any; // 'single' | 'all' | 'future'
    const event = await eventsService.update(req.userId!, (req.params as any).id, data, updateMode);
    return reply.send(event);
  });

  // DELETE /events/:id
  app.delete('/events/:id', { preHandler: [requireAuth] }, async (req, reply) => {
    const { deleteMode } = req.query as any;
    await eventsService.delete(req.userId!, (req.params as any).id, deleteMode);
    return reply.status(204).send();
  });

  // GET /events/search?q=
  app.get('/events/search', { preHandler: [requireAuth] }, async (req, reply) => {
    const { q } = req.query as any;
    const events = await eventsService.search(req.userId!, q);
    return reply.send(events);
  });
}