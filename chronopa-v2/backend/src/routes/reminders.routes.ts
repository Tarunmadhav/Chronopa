import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { remindersService } from '../services/reminders.service';
import { scheduleReminder, cancelReminder } from '../queue/helpers';
import { parseISO } from 'date-fns';

export async function reminderRoutes(app: FastifyInstance) {
  // GET /reminders?event_id=&task_id=
  app.get('/reminders', { preHandler: [requireAuth] }, async (req, reply) => {
    const { event_id, task_id } = req.query as any;
    const reminders = await remindersService.getByEventOrTask(req.userId!, event_id, task_id);
    return reply.send(reminders);
  });

  // POST /reminders
  app.post('/reminders', { preHandler: [requireAuth] }, async (req, reply) => {
    const data = z.object({
      eventId: z.string().optional(),
      taskId: z.string().optional(),
      fireAt: z.string().datetime(),
      offsetMinutes: z.number().int(),
      status: z.enum(['pending', 'fired', 'skipped']).default('pending'),
      snoozedUntil: z.string().datetime().optional(),
      checkinResponse: z.enum(['done', 'snooze', 'skip']).optional(),
      naturalLanguageInput: z.string().optional(),
    }).parse(req.body);

    // Ensure either eventId or taskId is provided
    if (!data.eventId && !data.taskId) {
      return reply.status(400).send({ error: 'Either eventId or taskId must be provided' });
    }

    // Convert string dates to Date objects
    const remindersData = {
      ...data,
      fireAt: parseISO(data.fireAt),
      snoozedUntil: data.snoozedUntil ? parseISO(data.snoozedUntil) : undefined,
    };

    const reminder = await remindersService.create(req.userId!, remindersData);
    // Enqueue BullMQ job
    if (data.status === 'pending') {
      await scheduleReminder(reminder.id, req.userId!, remindersData.fireAt, data.eventId ?? undefined);
    }
    return reply.status(201).send(reminder);
  });

  // PATCH /reminders/:id
  app.patch('/reminders/:id', { preHandler: [requireAuth] }, async (req, reply) => {
    const { id } = req.params as any;
    const updates = z.object({
      status: z.enum(['pending', 'fired', 'skipped', 'completed']).optional(),
      snoozedUntil: z.string().datetime().optional(),
      checkinResponse: z.enum(['done', 'snooze', 'skip']).optional(),
      naturalLanguageInput: z.string().optional(),
    }).parse(req.body);

    // Build updates object, only including fields that are actually provided
    const updatesToApply: any = {};
    if (updates.status !== undefined) {
      updatesToApply.status = updates.status;
    }
    if (updates.snoozedUntil !== undefined) {
      updatesToApply.snoozedUntil = updates.snoozedUntil ? parseISO(updates.snoozedUntil) : undefined;
    }
    if (updates.checkinResponse !== undefined) {
      updatesToApply.checkinResponse = updates.checkinResponse;
    }
    if (updates.naturalLanguageInput !== undefined) {
      updatesToApply.naturalLanguageInput = updates.naturalLanguageInput;
    }

    const reminder = await remindersService.update(req.userId!, id, updatesToApply);
    // If status changed to pending, (re)schedule; if cancelled/completed/skipped, remove job
    if (updates.status === 'pending') {
      // We need the fireAt from the reminder to schedule
      const updatedReminder = await remindersService.getById(req.userId!, id);
      if (updatedReminder && updatedReminder.fire_at) {
        await scheduleReminder(reminder.id, req.userId!, updatedReminder.fire_at, undefined);
      }
    } else if (updates.status === 'skipped' || updates.status === 'completed' || updates.status === 'fired') {
      await cancelReminder(reminder.id);
    }
    return reply.send(reminder);
  });

  // POST /reminders/:id/checkin
  app.post('/reminders/:id/checkin', { preHandler: [requireAuth] }, async (req, reply) => {
    const { id } = req.params as any;
    const data = z.object({
      response: z.enum(['done', 'snooze', 'skip']),
      naturalLanguageInput: z.string().optional(),
    }).parse(req.body);

    // The service now handles the PA processing, updating the reminder,
    // scheduling/canceling jobs, and broadcasting the WebSocket event.
    const result = await remindersService.checkin(req.userId!, id, data.response, data.naturalLanguageInput);
    return reply.send(result);
  });
}