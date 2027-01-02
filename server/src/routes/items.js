import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/index.js';
import { getAdminDb } from '../db/adminStore.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { persistUploadedImage, uploadMiddleware } from '../services/cloudinaryAdapter.js';
import { extractImageFeatures } from '../services/imageFeatures.js';
import { findPotentialDuplicates, haversineKm, recomputeAllMatchesForItem, scorePair } from '../services/aiMatcher.js';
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
    const adminDb = getAdminDb();
    const [items, users, matches] = await Promise.all([
      db.find('items'),
      db.find('users'),
      db.find('matches'),
    ]);
    const archive = adminDb.getItemArchive();
    const activeLost = items.filter((i) => i.type === 'lost' && i.status === 'active').length;
    const activeFound = items.filter((i) => i.type === 'found' && i.status === 'active').length;
    const returned = archive.filter((i) => ['returned', 'found_resolved'].includes(i.status)).length;
    return res.json({
      activeReports: activeLost + activeFound,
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

// Check existing FOUND items using AI text/category/colour/location matching — NO PHOTO REQUIRED!
router.post('/text-search-matches', requireAuth, async (req, res) => {
  try {
    const adminDb = getAdminDb();
    const settings = adminDb.getSettings();
    if (!settings.allowPhotoFreeLostSearch) {
      return res.status(403).json({ error: 'Photo-free search is currently disabled by the administrator.' });
    }

    const {
      title = '',
      description = '',
      category = '',
      color = '',
      brand = '',
      locationName = '',
      lat = null,
      lng = null,
      dateOccurred = '',
    } = req.body || {};

    const db = getDb();
    const foundItems = await db.find('items', { type: 'found', status: 'active' });

    const draft = {
      type: 'lost',
      title: title.trim() || category || 'item',
      description: description.trim(),
      category: category.trim(),
      color: color.trim(),
      brand: brand.trim(),
      dateOccurred: dateOccurred || new Date().toISOString().slice(0, 10),
      location: {
        name: locationName.trim(),
        lat: lat !== null && lat !== '' ? Number(lat) : null,
        lng: lng !== null && lng !== '' ? Number(lng) : null,
      },
      imageFeatures: null,
      tags: [],
    };

    const hasQuery = Boolean(title.trim() || description.trim() || brand.trim() || locationName.trim() || category);
    const ranked = [];
    for (const f of foundItems) {
      if (!hasQuery) {
        ranked.push({ item: stripInternal(f), score: 0, confidence: 'Recent', breakdown: {} });
        continue;
      }
      const result = await scorePair(draft, f);
      if (result.score >= 20 || foundItems.length <= 10) {
        ranked.push({
          item: stripInternal(f),
          score: result.score,
          confidence: result.confidence,
          breakdown: result.breakdown,
          distanceKm: result.distanceKm ?? null,
          engine: result.engine,
        });
      }
    }

    ranked.sort((a, b) => b.score - a.score);
    return res.json({ matches: ranked.slice(0, 12), totalFoundActive: foundItems.length });
  } catch (err) {
    console.error('[Items] Text match search error:', err);
    return res.status(500).json({ error: 'Failed to search existing found items.' });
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

// Browse & search active reports (found_resolved, returned, removed hidden from public browse)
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
      items = items.filter((i) => i.userId === req.user.id && i.status !== 'removed');
    } else if (status === 'returned') {
      items = items.filter((i) => ['returned', 'found_resolved'].includes(i.status));
    } else if (status === 'all') {
      items = items.filter((i) => i.status !== 'removed');
    } else {
      items = items.filter((i) => i.status === 'active');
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
    const adminDb = getAdminDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item || (item.status === 'removed' && !['admin', 'super_admin'].includes(req.user?.role))) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    await db.updateOne('items', { id: item.id }, { views: (item.views || 0) + 1 });

    let reporter = await db.findOne('users', { id: item.userId });
    if (!reporter) reporter = adminDb.findAdminById(item.userId);

    const isOwner = req.user && req.user.id === item.userId;
    const isAdmin = req.user && ['admin', 'super_admin'].includes(req.user.role);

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
      if (otherItem && otherItem.status === 'active') {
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
      reporterPhone: req.user.phone || '',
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
      foundByUserId: null,
      foundByName: null,
      flagReason: '',
      tags: parsedTags,
      views: 0,
      createdAt: now,
      updatedAt: now,
    };

    const db = getDb();
    await db.insert('items', item);
    // Always mirror into the SEPARATE Admin Database
    getAdminDb().syncItemArchive(item);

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

// Mark a LOST item as "Item Is Found!" (removes from active user listings & archives in Admin DB)
router.post('/:id/mark-found', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const adminDb = getAdminDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item) return res.status(404).json({ error: 'Report not found.' });

    const note = String(req.body?.note || '').trim();
    const now = new Date().toISOString();
    const updated = await db.updateOne(
      'items',
      { id: item.id },
      {
        status: 'found_resolved',
        foundByUserId: req.user.id,
        foundByName: req.user.name,
        foundNote: note,
        returnedAt: now,
        updatedAt: now,
      }
    );

    adminDb.syncItemArchive(updated, {
      archiveReason: note || `Marked as found by ${req.user.name}`,
      archivedAt: now,
    });

    if (item.userId !== req.user.id) {
      await sendUserNotification({
        userId: item.userId,
        type: 'return',
        title: 'Great News! Your Item Was Marked Found',
        body: `${req.user.name} marked "${item.title}" as FOUND.${note ? ` Note: ${note}` : ''}`,
        link: `/items/${item.id}`,
      });
    }

    return res.json({ item: stripInternal(updated) });
  } catch (err) {
    console.error('[Items] Mark found error:', err);
    return res.status(500).json({ error: 'Failed to mark item as found.' });
  }
});

// Mark an item as "Returned to Owner"
router.post('/:id/return', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const adminDb = getAdminDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item) return res.status(404).json({ error: 'Report not found.' });

    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);
    if (item.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Only the reporter or an administrator can mark this item returned.' });
    }

    const now = new Date().toISOString();
    const updated = await db.updateOne(
      'items',
      { id: item.id },
      {
        status: 'returned',
        returnedAt: now,
        returnedToUserId: req.body?.returnedToUserId || null,
        updatedAt: now,
      }
    );

    adminDb.syncItemArchive(updated, { archiveReason: 'Returned to owner', archivedAt: now });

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
    getAdminDb().syncItemArchive(updated, { archiveReason: `Flagged: ${reason}` });
    return res.json({ item: stripInternal(updated) });
  } catch (err) {
    console.error('[Items] Flag error:', err);
    return res.status(500).json({ error: 'Failed to flag report.' });
  }
});

// Delete report (owner can delete their own found/lost item; archived permanently in Admin DB!)
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const adminDb = getAdminDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item) return res.status(404).json({ error: 'Report not found.' });

    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);
    if (item.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to delete this report.' });
    }

    const now = new Date().toISOString();
    // Preserve permanently inside SEPARATE Admin Database for accountability
    adminDb.syncItemArchive(
      { ...item, status: isAdmin ? 'removed' : 'deleted_by_user' },
      {
        archiveReason: isAdmin ? `Removed by admin ${req.user.name}` : `Deleted by user ${req.user.name}`,
        archivedAt: now,
      }
    );

    await db.deleteOne('items', { id: item.id });
    return res.json({ success: true });
  } catch (err) {
    console.error('[Items] Delete error:', err);
    return res.status(500).json({ error: 'Failed to delete report.' });
  }
});

export default router;
