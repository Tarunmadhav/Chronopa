import { Worker, Job } from 'bullmq';
import { connection, pushQueue, renotifyQueue } from '../index';
import { db } from '../../db/client';
import { wsServer } from '../../realtime/server';

interface ReminderJob { reminderId: string; userId: string; eventId?: string; taskId?: string; }

export const reminderWorker = new Worker<ReminderJob>('reminder-scheduler', async (job: Job) => {
  const { reminderId, userId } = job.data;

  // Fetch reminder + event/task details
  const { rows } = await db.query(`
    SELECT r.*, e.title as event_title, e.start_time, t.title as task_title
    FROM reminders r
    LEFT JOIN events e ON r.event_id = e.id
    LEFT JOIN tasks t ON r.task_id = t.id
    WHERE r.id = $1 AND r.status = 'pending'
  `, [reminderId]);

  if (!rows.length) return; // Already handled

  const reminder = rows[0];
  const title = reminder.event_title || reminder.task_title || 'Reminder';

  // Update status to fired
  await db.query('UPDATE reminders SET status = $1 WHERE id = $2', ['fired', reminderId]);

  // Broadcast check-in via WebSocket
  wsServer.broadcastToUser(userId, {
    type: 'reminder:fire',
    payload: { reminderId, title, eventId: reminder.event_id, taskId: reminder.task_id, startTime: reminder.start_time }
  });

  // Send push notification
  await pushQueue.add('send-push', {
    userId,
    title: '⏰ ChronoPA Check-in',
    body: title,
    data: { reminderId, type: 'checkin' }
  });

  // Schedule re-notifier (if no response in 5 minutes)
  await renotifyQueue.add('re-notify', { reminderId, userId, attempt: 1 }, { delay: 5 * 60 * 1000 });

}, { connection, concurrency: 50 });