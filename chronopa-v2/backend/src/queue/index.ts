import { Queue, Worker, QueueEvents } from 'bullmq';
import IORedis from 'ioredis';

export const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });

export const reminderQueue = new Queue('reminder-scheduler', { connection });
export const pushQueue = new Queue('push-delivery', { connection });
export const renotifyQueue = new Queue('re-notifier', { connection });