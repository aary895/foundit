import express from 'express';
import { getDb } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const list = (await db.find('notifications', { userId: req.user.id })).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    const unreadCount = list.filter((n) => !n.read).length;
    return res.json({ notifications: list.slice(0, 40), unreadCount });
  } catch (err) {
    console.error('[Notifications] List error:', err);
    return res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.post('/:id/read', requireAuth, async (req, res) => {
  const db = getDb();
  const notif = await db.findOne('notifications', { id: req.params.id, userId: req.user.id });
  if (!notif) return res.status(404).json({ error: 'Notification not found.' });
  await db.updateOne('notifications', { id: notif.id }, { read: true });
  return res.json({ success: true });
});

router.post('/read-all', requireAuth, async (req, res) => {
  const db = getDb();
  const list = await db.find('notifications', { userId: req.user.id, read: false });
  for (const n of list) {
    await db.updateOne('notifications', { id: n.id }, { read: true });
  }
  return res.json({ success: true });
});

export default router;
