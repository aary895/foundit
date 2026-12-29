import express from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { recordAdminLog, requireAdmin, requireAuth, requirePermission, sanitizeUser } from '../middleware/auth.js';

const router = express.Router();

// Every admin route strictly requires authentication + admin/super_admin role
router.use(requireAuth, requireAdmin);

router.get('/overview', requirePermission('viewAnalytics'), async (_req, res) => {
  try {
    const db = getDb();
    const [users, items, matches, logs] = await Promise.all([
      db.find('users'),
      db.find('items'),
      db.find('matches'),
      db.find('adminLogs'),
    ]);

    const categoryCounts = {};
    const areaCounts = {};
    for (const item of items) {
      if (item.status === 'removed') continue;
      categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
      const area = item.location?.areaType || 'Public Place';
      areaCounts[area] = (areaCounts[area] || 0) + 1;
    }

    const totalReports = items.filter((i) => i.status !== 'removed').length;
    const lostReports = items.filter((i) => i.type === 'lost' && i.status !== 'removed').length;
    const foundReports = items.filter((i) => i.type === 'found' && i.status !== 'removed').length;
    const returnedItems = items.filter((i) => i.status === 'returned').length;
    const activeListings = items.filter((i) => i.status === 'active').length;
    const flaggedReports = items.filter((i) => i.status === 'flagged').length;
    const removedReports = items.filter((i) => i.status === 'removed').length;
    const admins = users.filter((u) => ['admin', 'super_admin'].includes(u.role));

    return res.json({
      stats: {
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.status === 'active').length,
        totalReports,
        lostReports,
        foundReports,
        returnedItems,
        activeListings,
        flaggedReports,
        removedReports,
        potentialMatches: matches.filter((m) => m.status !== 'dismissed').length,
        confirmedMatches: matches.filter((m) => m.status === 'confirmed').length,
        recoveryRate: totalReports > 0 ? Math.round((returnedItems / totalReports) * 100) : 0,
        adminCount: admins.length,
        maxAdmins: config.maxAdmins,
      },
      categories: Object.entries(categoryCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      areas: Object.entries(areaCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      recentLogs: logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8),
    });
  } catch (err) {
    console.error('[Admin] Overview error:', err);
    return res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

// Reports moderation
router.get('/reports', requirePermission('manageReports'), async (_req, res) => {
  const db = getDb();
  const items = (await db.find('items')).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return res.json({
    reports: items.map(({ imageFeatures, ...rest }) => rest),
  });
});

router.patch('/reports/:id/status', requirePermission('manageReports'), async (req, res) => {
  try {
    const { status, reason = '' } = req.body || {};
    if (!['active', 'flagged', 'removed', 'returned'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }
    const db = getDb();
    const item = await db.findOne('items', { id: req.params.id });
    if (!item) return res.status(404).json({ error: 'Report not found.' });

    const updated = await db.updateOne(
      'items',
      { id: item.id },
      {
        status,
        flagReason: reason || item.flagReason || '',
        returnedAt: status === 'returned' ? new Date().toISOString() : item.returnedAt,
        updatedAt: new Date().toISOString(),
      }
    );

    await recordAdminLog(
      req.user,
      `REPORT_${status.toUpperCase()}`,
      'item',
      item.id,
      `Changed "${item.title}" status from ${item.status} to ${status}.${reason ? ` Reason: ${reason}` : ''}`
    );

    return res.json({ report: updated });
  } catch (err) {
    console.error('[Admin] Report status error:', err);
    return res.status(500).json({ error: 'Failed to update report status.' });
  }
});

// User management
router.get('/users', requirePermission('manageUsers'), async (_req, res) => {
  const db = getDb();
  const users = await db.find('users');
  const items = await db.find('items');
  const reportCounts = {};
  for (const i of items) {
    reportCounts[i.userId] = (reportCounts[i.userId] || 0) + 1;
  }
  return res.json({
    users: users
      .map((u) => ({ ...sanitizeUser(u), reportCount: reportCounts[u.id] || 0 }))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
  });
});

router.patch('/users/:id/status', requirePermission('manageUsers'), async (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'suspended'].includes(status)) {
    return res.status(400).json({ error: 'Status must be "active" or "suspended".' });
  }
  const db = getDb();
  const target = await db.findOne('users', { id: req.params.id });
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.role === 'super_admin') {
    return res.status(403).json({ error: 'Cannot suspend the super administrator.' });
  }
  const updated = await db.updateOne('users', { id: target.id }, { status });
  await recordAdminLog(req.user, `USER_${status.toUpperCase()}`, 'user', target.id, `${status === 'suspended' ? 'Suspended' : 'Reactivated'} account ${target.email}.`);
  return res.json({ user: sanitizeUser(updated) });
});

// Super admin: manage authorized admins (capped at 7)
router.get('/admins', async (_req, res) => {
  const db = getDb();
  const users = await db.find('users');
  const admins = users.filter((u) => ['admin', 'super_admin'].includes(u.role)).map(sanitizeUser);
  return res.json({ admins, maxAdmins: config.maxAdmins });
});

router.post('/admins', async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only the Super Administrator can add administrator accounts.' });
  }
  try {
    const { name, email, password, permissions = {} } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, email, and password (6+ chars) are required.' });
    }
    const db = getDb();
    const users = await db.find('users');
    const adminCount = users.filter((u) => ['admin', 'super_admin'].includes(u.role)).length;
    if (adminCount >= config.maxAdmins) {
      return res.status(400).json({ error: `Maximum of ${config.maxAdmins} authorized administrator accounts reached.` });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (users.some((u) => u.email === normalizedEmail)) {
      return res.status(409).json({ error: 'Email already exists.' });
    }

    const admin = {
      id: `u-admin-${uuidv4().slice(0, 6)}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 10),
      phone: '',
      organization: 'FOUNDIT! Authorized Admin',
      avatarColor: '#0F2537',
      role: 'admin',
      adminPermissions: {
        manageReports: permissions.manageReports !== false,
        manageUsers: Boolean(permissions.manageUsers),
        viewLogs: permissions.viewLogs !== false,
        viewAnalytics: permissions.viewAnalytics !== false,
        manageAdmins: false,
      },
      privacy: {
        shareEmail: false,
        sharePhone: false,
        showApproximateLocation: true,
        emailNotifications: true,
        matchNotifications: true,
        pushNotifications: true,
      },
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    await db.insert('users', admin);
    await recordAdminLog(
      req.user,
      'ADMIN_CREATED',
      'user',
      admin.id,
      `Added authorized admin ${admin.email} (${adminCount + 1}/${config.maxAdmins} seats used).`
    );
    return res.status(201).json({ admin: sanitizeUser(admin) });
  } catch (err) {
    console.error('[Admin] Add admin error:', err);
    return res.status(500).json({ error: 'Failed to create admin account.' });
  }
});

router.patch('/admins/:id/permissions', async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only the Super Administrator can modify permissions.' });
  }
  const db = getDb();
  const target = await db.findOne('users', { id: req.params.id });
  if (!target || target.role !== 'admin') {
    return res.status(404).json({ error: 'Admin account not found.' });
  }
  const updated = await db.updateOne(
    'users',
    { id: target.id },
    {
      adminPermissions: {
        manageReports: Boolean(req.body?.manageReports),
        manageUsers: Boolean(req.body?.manageUsers),
        viewLogs: Boolean(req.body?.viewLogs),
        viewAnalytics: Boolean(req.body?.viewAnalytics),
        manageAdmins: false,
      },
    }
  );
  await recordAdminLog(req.user, 'ADMIN_PERMISSIONS_UPDATED', 'user', target.id, `Updated RBAC permissions for ${target.email}.`);
  return res.json({ admin: sanitizeUser(updated) });
});

router.delete('/admins/:id', async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only the Super Administrator can remove administrators.' });
  }
  const db = getDb();
  const target = await db.findOne('users', { id: req.params.id });
  if (!target || target.role !== 'admin') {
    return res.status(404).json({ error: 'Removable admin account not found.' });
  }
  await db.deleteOne('users', { id: target.id });
  await recordAdminLog(req.user, 'ADMIN_REMOVED', 'user', target.id, `Removed authorized admin ${target.email}.`);
  return res.json({ success: true });
});

// Audit / activity logs
router.get('/logs', requirePermission('viewLogs'), async (_req, res) => {
  const db = getDb();
  const logs = (await db.find('adminLogs')).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return res.json({ logs });
});

export default router;
