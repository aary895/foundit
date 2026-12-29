import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/index.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { persistUploadedImage, uploadMiddleware } from '../services/cloudinaryAdapter.js';
import { extractImageFeatures } from '../services/imageFeatures.js';
import { findPotentialDuplicates, haversineKm, recomputeAllMatchesForItem } from '../services/aiMatcher.js';
import { sendUserNotification } from '../services/fcmAdapter.js';

const router = express.Router();

function stripInternal(item) {
  if (!item) return null;
  const { imageFeatures, ...rest } = item;
  return {
    ...rest,
    dominantHex: imageFeatures?.dominantHex || null,
  };
}

// Public platform stats for HomePage hero
router.get('/stats/summary', async (_req, res) => {
  try {
    const db = getDb();
    const [items, users, matches] = await Promise.all([
      db.find('items'),
      db.find('users'),
      db.find('matches'),
    ]);
    const activeLost = items.filter((i) => i.type === 'lost' && i.status === 'active').length;
    const activeFound = items.filter((i) => i.type === 'found' && i.status === 'active').length;
    const returned = items.filter((i) => i.status === 'returned').length;
    const totalActive = activeLost + activeFound;
    return res.json({
      activeReports: totalActive,
      activeLost,
      activeFound,
      returnedItems: returned,
      registeredUsers: users.length,
      potentialMatches: matches.filter((m) => m.status !== 'dismissed').length,
      databaseMode: db.mode,
    });
  } catch (err) {
    console.error('[Items] Stats error:', err);
    return res.status(500).json({ error: 'Failed to load platform stats.' });
  }
});

// Duplicate check while user drafts a report
router.post('/check-duplicates', requireAuth, async (req, res) => {
  try {
    const { type, title = '', description = '', category = '', color = '', brand = '', locationName = '', lat = null, lng = null } = req.body || {};
    if (!type || !title.trim()) return res.json({ duplicates: [] });
    const duplicates = await findPotentialDuplicates({
      type,
      title,
      description,
      category,
      color,
      brand,
      dateOccurred: new Date().toISOString().slice(0, 10),
      location: {
        name: locationName,
        lat: lat !== null ? Number(lat) : null,
        lng: lng !== null ? Number(lng) : null,
      },
      tags: [],
    });
    return res.json({ duplicates });
  } catch (err) {
    console.error('[Items] Duplicate check error:', err);
    return res.status(500).json({ error: 'Duplicate check failed.' });
  }
});

// Browse & search reports with filters + optional geo radius
router.get('/', optionalAuth, async (req, res) => {
  try {
    const db = getDb();
    const {
      type,
      category,
      areaType,
      status = 'active',
      search = '',
      dateFrom = '',
      dateTo = '',
      lat,
      lng,
      radiusKm,
      mine,
      sort = 'newest',
    } = req.query;

    let items = await db.find('items');

    if (mine === 'true' && req.user) {
      items = items.filter((i) => i.userId === req.user.id);
    } else if (status === 'all') {
      items = items.filter((i) => i.status !== 'removed');
    } else {
      items = items.filter((i) => i.status === status);
    }

    if (type && ['lost', 'found'].includes(type)) {
      items = items.filter((i) => i.type === type);
    }
    if (category && category !== 'All') {
      items = items.filter((i) => i.category === category);
    }
    if (areaType && areaType !== 'All') {
      items = items.filter((i) => i.location?.areaType === areaType);
    }
    if (dateFrom) {
      items = items.filter((i) => (i.dateOccurred || '') >= dateFrom);
    }
    if (dateTo) {
      items = items.filter((i) => (i.dateOccurred || '') <= dateTo);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter((i) => {
        const hay = `${i.title} ${i.description} ${i.category} ${i.brand} ${i.color} ${i.location?.name || ''} ${i.location?.address || ''} ${(i.tags || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      });
    }

    const userLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : null;
    const maxRadius = radiusKm !== undefined && radiusKm !== '' ? Number(radiusKm) : null;

    items = items.map((item) => {
      const dist =
        userLat !== null && userLng !== null
          ? haversineKm(userLat, userLng, item.location?.lat, item.location?.lng)
          : null;
      return { ...stripInternal(item), distanceKm: dist !== null ? Number(dist.toFixed(2)) : null };
    });

    if (maxRadius !== null && userLat !== null && userLng !== null) {
      items = items.filter((i) => i.distanceKm !== null && i.distanceKm <= maxRadius);
    }

    // Attach top match score badge per item
    const allMatches = await db.find('matches');
    const scoreMap = {};
    for (const m of allMatches) {
      if (m.status === 'dismissed') continue;
      scoreMap[m.lostItemId] = Math.max(scoreMap[m.lostItemId] || 0, m.score);
      scoreMap[m.foundItemId] = Math.max(scoreMap[m.foundItemId] || 0, m.score);
    }
    items = items.map((i) => ({ ...i, topMatchScore: scoreMap[i.id] || 0 }));

    if (sort === 'distance' && userLat !== null && userLng !== null) {
      items.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    } else if (sort === 'oldest') {
      items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sort === 'match') {
      items.sort((a, b) => b.topMatchScore - a.topMatchScore);
    } else {
      items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return res.json({ items, total: items.length });
  } catch (err) {
    console.error('[Items] List error:', err);
    return res.status(500).json({ error: 'Failed to load items.' });
  }
});

// Single item detail with privacy-respecting contact visibility & AI matches
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const db = getDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item || (item.status === 'removed' && !['admin', 'super_admin'].includes(req.user?.role))) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    await db.updateOne('items', { id: item.id }, { views: (item.views || 0) + 1 });

    const reporter = await db.findOne('users', { id: item.userId });
    const isOwner = req.user && req.user.id === item.userId;
    const isAdmin = req.user && ['admin', 'super_admin'].includes(req.user.role);

    // Check if requester already has a conversation where contact was explicitly shared
    let sharedByOwner = false;
    if (req.user && !isOwner) {
      const convs = await db.find('conversations', { itemId: item.id });
      const relevant = convs.find((c) => c.participants.includes(req.user.id) && c.participants.includes(item.userId));
      sharedByOwner = Boolean(relevant?.contactSharedBy?.includes(item.userId));
    }

    const reporterPublic = reporter
      ? {
          id: reporter.id,
          name: reporter.name,
          organization: reporter.organization || '',
          avatarColor: reporter.avatarColor || '#0D9488',
          memberSince: reporter.createdAt,
          email: isOwner || isAdmin || reporter.privacy?.shareEmail || sharedByOwner ? reporter.email : null,
          phone: isOwner || isAdmin || reporter.privacy?.sharePhone || sharedByOwner ? reporter.phone : null,
          contactPrivate: !(reporter.privacy?.shareEmail || reporter.privacy?.sharePhone || sharedByOwner),
        }
      : { id: item.userId, name: item.reporterName, contactPrivate: true };

    const allMatches = await db.find('matches');
    const related = allMatches
      .filter((m) => (m.lostItemId === item.id || m.foundItemId === item.id) && m.status !== 'dismissed')
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const enrichedMatches = [];
    for (const m of related) {
      const otherId = m.lostItemId === item.id ? m.foundItemId : m.lostItemId;
      const otherItem = await db.findOne('items', { id: otherId });
      if (otherItem && otherItem.status !== 'removed') {
        enrichedMatches.push({
          ...m,
          otherItem: stripInternal(otherItem),
        });
      }
    }

    return res.json({
      item: { ...stripInternal(item), views: (item.views || 0) + 1 },
      reporter: reporterPublic,
      matches: enrichedMatches,
    });
  } catch (err) {
    console.error('[Items] Detail error:', err);
    return res.status(500).json({ error: 'Failed to load item details.' });
  }
});

// Create Lost or Found report with optional photo upload
router.post('/', requireAuth, uploadMiddleware.single('image'), async (req, res) => {
  try {
    const body = req.body || {};
    const {
      type,
      title,
      category,
      color = '',
      brand = '',
      description,
      dateOccurred,
      locationName,
      locationAddress = '',
      areaType = 'Public Place',
      lat,
      lng,
      locationSource = 'map',
      sensitive = 'false',
      verificationQuestion = '',
      verificationHint = '',
      tags = '',
    } = body;

    if (!['lost', 'found'].includes(type)) {
      return res.status(400).json({ error: 'Report type must be either "lost" or "found".' });
    }
    if (!title?.trim() || !category?.trim() || !description?.trim() || !locationName?.trim()) {
      return res.status(400).json({ error: 'Title, category, description, and location are required.' });
    }

    const { imageUrl, localPath } = await persistUploadedImage(req.file);
    const imageFeatures = localPath ? await extractImageFeatures(localPath) : null;

    const parsedTags = String(tags || '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const parsedLat = lat !== undefined && lat !== '' && !Number.isNaN(Number(lat)) ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== '' && !Number.isNaN(Number(lng)) ? Number(lng) : null;

    const now = new Date().toISOString();
    const item = {
      id: `item-${uuidv4().slice(0, 8)}`,
      userId: req.user.id,
      reporterName: req.user.name,
      type,
      title: title.trim(),
      category: category.trim(),
      color: color.trim(),
      brand: brand.trim(),
      description: description.trim(),
      dateOccurred: dateOccurred || now.slice(0, 10),
      location: {
        name: locationName.trim(),
        address: locationAddress.trim(),
        areaType,
        lat: parsedLat,
        lng: parsedLng,
        source: locationSource,
      },
      imageUrl,
      imageFeatures,
      sensitive: sensitive === 'true' || sensitive === true,
      verificationQuestion: verificationQuestion.trim(),
      verificationHint: verificationHint.trim(),
      status: 'active',
      returnedAt: null,
      returnedToUserId: null,
      flagReason: '',
      tags: parsedTags,
      views: 0,
      createdAt: now,
      updatedAt: now,
    };

    const db = getDb();
    await db.insert('items', item);

    // Run AI matching engine immediately against opposite-type active reports
    const newMatches = await recomputeAllMatchesForItem(item, { notify: true });

    return res.status(201).json({
      item: stripInternal(item),
      matchesFound: newMatches.length,
    });
  } catch (err) {
    console.error('[Items] Create error:', err);
    return res.status(500).json({ error: err.message || 'Failed to submit report.' });
  }
});

// Mark an item as "Returned to Owner"
router.post('/:id/return', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item) return res.status(404).json({ error: 'Report not found.' });

    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);
    if (item.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Only the reporter or an administrator can mark this item returned.' });
    }

    const updated = await db.updateOne(
      'items',
      { id: item.id },
      {
        status: 'returned',
        returnedAt: new Date().toISOString(),
        returnedToUserId: req.body?.returnedToUserId || null,
        updatedAt: new Date().toISOString(),
      }
    );

    if (req.body?.returnedToUserId) {
      await sendUserNotification({
        userId: req.body.returnedToUserId,
        type: 'return',
        title: 'Item Marked as Returned!',
        body: `"${item.title}" has been marked as Returned to Owner. Glad FOUNDIT! helped!`,
        link: `/items/${item.id}`,
      });
    }

    return res.json({ item: stripInternal(updated) });
  } catch (err) {
    console.error('[Items] Return error:', err);
    return res.status(500).json({ error: 'Failed to update status.' });
  }
});

// Flag suspicious or inappropriate listing
router.post('/:id/flag', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item) return res.status(404).json({ error: 'Report not found.' });
    const reason = (req.body?.reason || 'Reported as suspicious by community user').trim();
    const updated = await db.updateOne(
      'items',
      { id: item.id },
      { flagReason: reason, status: item.status === 'active' ? 'flagged' : item.status, updatedAt: new Date().toISOString() }
    );
    return res.json({ item: stripInternal(updated) });
  } catch (err) {
    console.error('[Items] Flag error:', err);
    return res.status(500).json({ error: 'Failed to flag report.' });
  }
});

// Delete report (owner or admin)
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item) return res.status(404).json({ error: 'Report not found.' });
    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);
    if (item.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to delete this report.' });
    }
    await db.deleteOne('items', { id: item.id });
    return res.json({ success: true });
  } catch (err) {
    console.error('[Items] Delete error:', err);
    return res.status(500).json({ error: 'Failed to delete report.' });
  }
});

export default router;
