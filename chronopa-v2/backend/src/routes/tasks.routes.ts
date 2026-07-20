import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { tasksService } from '../services/tasks.service';

export async function taskRoutes(app: FastifyInstance) {
  // GET /tasks?filter=all|today|overdue|priority:high|priority:medium|priority:low
  app.get('/tasks', { preHandler: [requireAuth] }, async (req, reply) => {
    const { filter } = req.query as any;
    const tasks = await tasksService.getFilter(req.userId!, filter || 'all');
    return reply.send(tasks);
  });

  // POST /tasks
  app.post('/tasks', { preHandler: [requireAuth] }, async (req, reply) => {
    const { title, notes, priority, dueDate, linkedEventId } = req.body as any;
    const task = await tasksService.create(req.userId!, { title, notes, priority, dueDate, linkedEventId });
    return reply.status(201).send(task);
  });

  // PATCH /tasks/:id (update any field including completing)
  app.patch('/tasks/:id', { preHandler: [requireAuth] }, async (req, reply) => {
    const { id } = req.params as any;
    const updates = req.body as any;
    const task = await tasksService.update(req.userId!, id, updates);
    return reply.send(task);
  });

  // DELETE /tasks/:id
  app.delete('/tasks/:id', { preHandler: [requireAuth] }, async (req, reply) => {
    const { id } = req.params as any;
    await tasksService.delete(req.userId!, id);
    return reply.status(204).send();
  });

  // GET /tasks/history (completed tasks, paginated)
  app.get('/tasks/history', { preHandler: [requireAuth] }, async (req, reply) => {
    const { page = 1, limit = 20 } = req.query as any;
    const { tasks, total } = await tasksService.getHistory(req.userId!, parseInt(page), parseInt(limit));
    return reply.send({ tasks, total });
  });

  // GET /tasks/streak (current streak + calendar data)
  app.get('/tasks/streak', { preHandler: [requireAuth] }, async (req, reply) => {
    const { current, calendar } = await tasksService.getStreak(req.userId!);
    return reply.send({ current, calendar });
  });
}