import { reminderQueue } from './index';
import { parseISO } from 'date-fns';
import { db } from '../db/client';

export async function scheduleReminder(reminderId: string, userId: string, fireAt: Date, eventId?: string) {
  const delay = fireAt.getTime() - Date.now();
  if (delay < 0) return; // Past — don't schedule
  const job = await reminderQueue.add('fire-reminder', { reminderId, userId, eventId }, { delay, jobId: reminderId, removeOnComplete: true });
  await db.query('UPDATE reminders SET bull_job_id = $1 WHERE id = $2', [job.id, reminderId]);
}

export async function cancelReminder(reminderId: string) {
  const { rows } = await db.query('SELECT bull_job_id FROM reminders WHERE id = $1', [reminderId]);
  if (rows[0]?.bull_job_id) {
    const job = await reminderQueue.getJob(rows[0].bull_job_id);
    if (job) await job.remove();
  }
}