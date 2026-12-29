import express from 'express';
import { getDb } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { recomputeAllMatchesForItem } from '../services/aiMatcher.js';

const router = express.Router();

function stripItem(item) {
  if (!item) return null;
  const { imageFeatures, ...rest } = item;
  return rest;
}

// Get all AI-generated matches involving the current user's reports
router.get('/mine', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const allItems = await db.find('items');
    const itemMap = Object.fromEntries(allItems.map((i) => [i.id, i]));
    const myItemIds = new Set(allItems.filter((i) => i.userId === req.user.id).map((i) => i.id));

    const allMatches = await db.find('matches');
    const mine = allMatches
      .filter((m) => myItemIds.has(m.lostItemId) || myItemIds.has(m.foundItemId))
      .map((m) => ({
        ...m,
        lostItem: stripItem(itemMap[m.lostItemId]),
        foundItem: stripItem(itemMap[m.foundItemId]),
        myRole: myItemIds.has(m.lostItemId) ? 'lost_owner' : 'finder',
      }))
      .filter((m) => m.lostItem && m.foundItem && m.lostItem.status !== 'removed' && m.foundItem.status !== 'removed')
      .sort((a, b) => b.score - a.score);

    return res.json({ matches: mine });
  } catch (err) {
    console.error('[Matches] List mine error:', err);
    return res.status(500).json({ error: 'Failed to load matches.' });
  }
});

// Re-run AI matching across all of the user's active reports
router.post('/recompute', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const myItems = await db.find('items', { userId: req.user.id, status: 'active' });
    let count = 0;
    for (const item of myItems) {
      const updated = await recomputeAllMatchesForItem(item, { notify: false });
      count += updated.length;
    }
    return res.json({ recomputed: count });
  } catch (err) {
    console.error('[Matches] Recompute error:', err);
    return res.status(500).json({ error: 'Failed to recompute matches.' });
  }
});

// Submit user feedback ("Looks like a match" or "Not a match")
router.post('/:id/feedback', requireAuth, async (req, res) => {
  try {
    const { decision } = req.body || {};
    if (!['confirmed', 'dismissed'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be "confirmed" or "dismissed".' });
    }
    const db = getDb();
    const match = await db.findOne('matches', { id: req.params.id });
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const lostItem = await db.findOne('items', { id: match.lostItemId });
    const foundItem = await db.findOne('items', { id: match.foundItemId });
    if (![lostItem?.userId, foundItem?.userId].includes(req.user.id)) {
      return res.status(403).json({ error: 'Not authorized to update this match.' });
    }

    const feedbackBy = { ...(match.feedbackBy || {}), [req.user.id]: decision };
    const updated = await db.updateOne('matches', { id: match.id }, { status: decision, feedbackBy });
    return res.json({ match: updated });
  } catch (err) {
    console.error('[Matches] Feedback error:', err);
    return res.status(500).json({ error: 'Failed to save match feedback.' });
  }
});

export default router;
