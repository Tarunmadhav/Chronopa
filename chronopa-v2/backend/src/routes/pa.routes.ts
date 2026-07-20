import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { paService } from '../services/pa.service';
import { eventsService } from '../services/events.service';
import { tasksService } from '../services/tasks.service';
import { db } from '../db/client';

export async function paRoutes(app: FastifyInstance) {
  // GET /pa/today-briefing
  app.get('/pa/today-briefing', { preHandler: [requireAuth] }, async (req, reply) => {
    const userId = req.userId!;
    const now = new Date();
    const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    const endOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));

    // Get user's name for personalization
    const { rows: userRows } = await db.query(
      'SELECT name FROM users WHERE id = $1',
      [userId]
    );
    const userName = userRows[0]?.name ?? '';

    const [events, tasks] = await Promise.all([
      eventsService.getRange(userId, startOfDay, endOfDay),
      tasksService.getDueToday(userId), // we need to implement getDueToday in tasksService
    ]);

    // Generate the script for the personal assistant to speak
    const script = await paService.buildTodayScript(events, tasks, userName, 'UTC');

    return reply.send({
      events: events.map(e => ({ title: e.title, startTime: e.start_time, location: e.location })),
      tasks: tasks.map(t => ({ title: t.title, priority: t.priority })),
      eventCount: events.length,
      taskCount: tasks.length,
      script, // <-- Add the script for TTS
    });
  });

  // POST /pa/parse-time
  app.post('/pa/parse-time', { preHandler: [requireAuth] }, async (req, reply) => {
    const { input, timezone } = z.object({
      input: z.string(),
      timezone: z.string().optional(),
    }).parse(req.body);

    const result = await paService.parseNaturalTime(input, new Date(), timezone ?? 'UTC');
    return reply.send({ isoTime: result.toISOString() });
  });
}