import { Worker, Job } from 'bullmq';
import webpush from 'web-push';
import { connection } from '../index';
import { db } from '../../db/client';
import { getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

// Initialize Firebase Admin SDK (if credentials are available)
// In a real app, you would initialize with a service account.
// For now, we check if the admin SDK is already initialized by trying to get the apps.
let firebaseInitialized = false;
try {
  if (getApps().length > 0) {
    firebaseInitialized = true;
  }
} catch (e) {
  // This shouldn't happen, but just in case
  console.warn('Failed to check Firebase apps:', e);
}

// VAPID details for web push
const vapidDetails = {
  publicKey: process.env.VAPID_PUBLIC_KEY!,
  privateKey: process.env.VAPID_PRIVATE_KEY!,
  subject: process.env.VAPID_SUBJECT,
};

interface PushJobData {
  userId: string;
  payload: {
    type: 'checkin' | 'sync';
    // For checkin
    reminderId?: string;
    title?: string;
    // For sync
    // ... other sync data if needed
  };
}

const worker = new Worker(
  'push',
  async (job: Job) => {
    const { userId, payload } = job.data as PushJobData;

    // Get user's push subscriptions
    const { rows } = await db.query(
      `SELECT platform, endpoint, fcm_token, p256dh, auth FROM push_subscriptions WHERE user_id = $1 AND is_active = TRUE`,
      [userId]
    );

    for (const sub of rows) {
      if (sub.platform === 'android') {
        // Send FCM notification
        if (firebaseInitialized && sub.fcm_token) {
          const message = {
            token: sub.fcm_token,
            notification: {
              title: payload.title ?? 'ChronoPA',
              body: payload.type === 'checkin' ? 'You have a pending check-in!' : 'Sync initiated',
            },
            data: payload,
          };
          await getMessaging().send(message);
        }
      } else if (sub.platform === 'web') {
        // Send web push notification
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh!,
            auth: sub.auth!,
          },
        };

        const payloadStr = JSON.stringify(payload);
        const options: any = {
          vapidDetails,
        };

        try {
          await webpush.sendNotification(pushSubscription, payloadStr, options);
        } catch (err: any) {
          // If subscription is expired or invalid, deactivate it
          if (err.statusCode === 410 || err.statusCode === 404) {
            await db.query(
              'UPDATE push_subscriptions SET is_active = FALSE WHERE user_id = $1 AND endpoint = $2',
              [userId, sub.endpoint]
            );
          }
          console.error('Failed to send web push notification:', err);
        }
      }
    }
  },
  { connection }
);

worker.on('failed', (job: Job | undefined, err: any) => {
  if (job) {
    console.error(`Push job ${job.id} failed:`, err);
  } else {
    console.error('Push job failed (job undefined):', err);
  }
});

// We don't export anything because the worker is registered by importing this module