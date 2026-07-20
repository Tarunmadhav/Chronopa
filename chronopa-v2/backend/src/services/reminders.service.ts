import { withUser } from '../db/client';
import { db } from '../db/client';
import { parseISO } from 'date-fns';
import { formatISO } from 'date-fns';
import { paService } from './pa.service';
import { scheduleReminder, cancelReminder } from '../queue/helpers';

export interface Reminder {
  id: string;
  user_id: string;
  event_id?: string;
  task_id?: string;
  fire_at: Date;
  offset_minutes: number;
  status: 'pending' | 'fired' | 'skipped' | 'completed';
  snoozed_until?: Date;
  checkin_response?: 'done' | 'snooze' | 'skip';
  natural_language_input?: string;
  retry_count: number;
  bull_job_id?: string;
  created_at: Date;
}

interface ReminderCreateInput {
  eventId?: string | undefined;
  taskId?: string | undefined;
  fireAt: Date; // ISO string parsed
  offsetMinutes: number;
  status?: 'pending' | 'fired' | 'skipped';
  snoozedUntil?: Date | undefined;
  checkinResponse?: 'done' | 'snooze' | 'skip' | undefined;
  naturalLanguageInput?: string | undefined;
}

interface ReminderUpdateInput {
  eventId?: string | undefined;
  taskId?: string | undefined;
  fireAt?: Date | undefined;
  offsetMinutes?: number | undefined;
  status?: 'pending' | 'fired' | 'skipped' | 'completed';
  snoozedUntil?: Date | undefined;
  checkinResponse?: 'done' | 'snooze' | 'skip' | undefined;
  naturalLanguageInput?: string | undefined;
}

export class RemindersService {
  async create(userId: string, data: ReminderCreateInput): Promise<Reminder> {
    const { eventId, taskId, fireAt, offsetMinutes, status = 'pending', snoozedUntil, checkinResponse, naturalLanguageInput } = data;
    const { rows } = await db.query(
      `INSERT INTO reminders (user_id, event_id, task_id, fire_at, offset_minutes, status, snoozed_until, checkin_response, natural_language_input, retry_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        userId,
        eventId ?? null,
        taskId ?? null,
        fireAt,
        offsetMinutes,
        status,
        snoozedUntil ?? null,
        checkinResponse ?? null,
        naturalLanguageInput ?? null,
        0,
      ]
    );
    const reminder = rows[0];
    // Schedule the reminder if status is pending
    if (reminder.status === 'pending') {
      await scheduleReminder(reminder.id, userId, reminder.fire_at, reminder.event_id ?? undefined);
    }
    return reminder;
  }

  async update(userId: string, id: string, updates: ReminderUpdateInput): Promise<Reminder> {
    const { eventId, taskId, fireAt, offsetMinutes, status, snoozedUntil, checkinResponse, naturalLanguageInput } = updates;
    const setParts: string[] = [];
    const values: any[] = [userId, id];

    const addField = (key: string, value: any) => {
      if (value !== undefined && value !== null) {
        setParts.push(`${key} = $${setParts.length + 3}`);
        values.push(value);
      }
    };

    if (eventId !== undefined) addField('event_id', eventId);
    if (taskId !== undefined) addField('task_id', taskId);
    if (fireAt !== undefined) addField('fire_at', fireAt);
    if (offsetMinutes !== undefined) addField('offset_minutes', offsetMinutes);
    if (status !== undefined) addField('status', status);
    if (snoozedUntil !== undefined) addField('snoozed_until', snoozedUntil);
    if (checkinResponse !== undefined) addField('checkin_response', checkinResponse);
    if (naturalLanguageInput !== undefined) addField('natural_language_input', naturalLanguageInput);

    if (setParts.length === 0) {
      const { rows } = await db.query('SELECT * FROM reminders WHERE id = $1 AND user_id = $2', [id, userId]);
      return rows[0];
    }

    setParts.push('updated_at = NOW()');
    const query = `
      UPDATE reminders
      SET ${setParts.join(', ')}
      WHERE id = $1 AND user_id = $2
      RETURNING *
    `;

    const { rows } = await db.query(query, values);
    return rows[0];
  }

  async delete(userId: string, id: string): Promise<Reminder> {
    const { rows } = await db.query(
      'DELETE FROM reminders WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );
    return rows[0];
  }

  async getById(userId: string, id: string): Promise<Reminder | null> {
    const { rows } = await db.query(
      'SELECT * FROM reminders WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    return rows[0] ?? null;
  }

  async getByEventOrTask(userId: string, eventId: string | undefined, taskId: string | undefined): Promise<Reminder[]> {
    const where: string[] = ['user_id = $1'];
    const values: any[] = [userId];
    let paramIndex = 2;

    if (eventId !== undefined) {
      where.push(`event_id = $${paramIndex++}`);
      values.push(eventId);
    }
    if (taskId !== undefined) {
      where.push(`task_id = $${paramIndex++}`);
      values.push(taskId);
    }

    const query = `
      SELECT * FROM reminders
      WHERE ${where.join(' AND ')}
    `;

    const { rows } = await db.query(query, values);
    return rows;
  }

  async checkin(
    userId: string,
    id: string,
    response: 'done' | 'snooze' | 'skip',
    naturalLanguageInput?: string
  ): Promise<{ nextFireAt?: Date; confirmationText: string }> {
    const reminder = await this.getById(userId, id);
    if (!reminder) {
      throw new Error('Reminder not found');
    }

    // Delegate to PA service for processing
    const result = await paService.processCheckinResponse(
      id,
      response,
      naturalLanguageInput,
      undefined // TODO: get user timezone from settings
    );

    // Update reminder based on response
    if (response === 'done') {
      await this.update(userId, id, { status: 'completed' });
      // Cancel any pending jobs
      if (reminder.bull_job_id) {
        await cancelReminder(reminder.id);
      }
    } else if (response === 'skip') {
      await this.update(userId, id, { status: 'skipped' });
      if (reminder.bull_job_id) {
        await cancelReminder(reminder.id);
      }
    } else if (response === 'snooze' && naturalLanguageInput) {
      // If we have a nextFireAt from the PA service, use it to reschedule
      if (result.nextFireAt) {
        await this.update(userId, id, {
          snoozedUntil: result.nextFireAt,
          status: 'pending', // after snooze, it's pending again
        });
        // Cancel old job and schedule new one
        if (reminder.bull_job_id) {
          await cancelReminder(reminder.id);
        }
        await scheduleReminder(id, userId, result.nextFireAt, reminder.event_id ?? undefined);
      }
    }

    return result;
  }
}

export const remindersService = new RemindersService();