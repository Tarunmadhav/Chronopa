import { Worker, Job } from 'bullmq';
import { connection } from '../index';
import { db } from '../../db/client';
import { wsServer } from '../../realtime/server';
import { pushQueue, renotifyQueue } from '../index';

export const renotifyWorker = new Worker('re-notifier', async (job: Job) => {
  const { reminderId, userId, attempt } = job.data;
  const MAX_RETRIES = 3;

  const { rows } = await db.query('SELECT status FROM reminders WHERE id = $1', [reminderId]);
  if (!rows.length || rows[0].status !== 'fired') return; // Already responded

  if (attempt >= MAX_RETRIES) {
    await db.query('UPDATE reminders SET status = $1 WHERE id = $2', ['skipped', reminderId]);
    return;
  }

  // Re-send push and WebSocket
  wsServer.broadcastToUser(userId, { type: 'reminder:fire', payload: { reminderId, attempt } });
  await pushQueue.add('send-push', { userId, title: '⏰ Still waiting...', body: 'Tap to respond', data: { reminderId } });
  await renotifyQueue.add('re-notify', { reminderId, userId, attempt: attempt + 1 }, { delay: 5 * 60 * 1000 });

}, { connection });