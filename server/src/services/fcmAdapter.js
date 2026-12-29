import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/index.js';
import { config } from '../config.js';

let ioRef = null;

export function attachSocketIO(io) {
  ioRef = io;
}

export async function sendUserNotification({ userId, type = 'match', title, body, link = '' }) {
  const db = getDb();
  const notif = {
    id: `notif-${uuidv4().slice(0, 10)}`,
    userId,
    type,
    title,
    body,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  };
  await db.insert('notifications', notif);

  // Real-time in-app delivery via Socket.IO
  if (ioRef) {
    ioRef.to(`user:${userId}`).emit('notification:new', notif);
  }

  // Optional Firebase Cloud Messaging (FCM) delivery hook
  if (config.fcmEnabled) {
    console.log(`[FCM] Would dispatch push notification to ${userId}: ${title}`);
  }

  return notif;
}
