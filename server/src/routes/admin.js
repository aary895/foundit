import express from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { getAdminDb } from '../db/adminStore.js';
import { recordAdminLog, requireAdmin, requireAuth, requirePermission, sanitizeUser } from '../middleware/auth.js';
import { getSmsGatewayStatus, normalizePhone } from '../services/smsOtpService.js';
import { sendUserNotification } from '../services/fcmAdapter.js';

const router = express.Router();

// Strictly restricted to authorized admins (max 4 seats: 1 Super Admin + 3 added by Super Admin)
router.use(requireAuth, requireAdmin);

router.get('/overview', requirePermission('viewAnalytics'), async (_req, res) => {
  try {
    const db = getDb();
    const adminDb = getAdminDb();
    const [users, activeItems, matches] = await Promise.all([
      db.find('users'),
      db.find('items'),
      db.find('matches'),
    ]);

    const archive = adminDb.getItemArchive();
    const admins = adminDb.getAdmins();
    const smsStatus = getSmsGatewayStatus();

    const categoryCounts = {};
    const areaCounts = {};
    for (const item of archive) {
      categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
      const area = item.location?.areaType || 'Public Place';
      areaCounts[area] = (areaCounts[area] || 0) + 1;
    }

    const totalReports = archive.length;
    const lostReports = archive.filter((i) => i.type === 'lost').length;
    const foundReports = archive.filter((i) => i.type === 'found').length;
    const returnedItems = archive.filter((i) => ['returned', 'found_resolved'].includes(i.status)).length;
    const deletedByUsers = archive.filter((i) => i.status === 'deleted_by_user').length;
    const activeListings = activeItems.filter((i) => i.status === 'active').length;
    const flaggedReports = archive.filter((i) => i.status === 'flagged').length;
    const removedReports = archive.filter((i) => i.status === 'removed').length;

    return res.json({
      stats: {
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.status === 'active').length,
        suspendedUsers: users.filter((u) => u.status === 'suspended').length,
        totalReports,
        lostReports,
        foundReports,
        returnedItems,
        deletedByUsers,
        activeListings,
        flaggedReports,
        removedReports,
        potentialMatches: matches.filter((m) => m.status !== 'dismissed').length,
        recoveryRate: totalReports > 0 ? Math.round((returnedItems / totalReports) * 100) : 0,
        adminCount: admins.length,
        maxAdmins: config.maxAdmins,
      },
      adminDbMode: adminDb.mode,
      smsStatus,
      categories: Object.entries(categoryCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      areas: Object.entries(areaCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      recentLogs: adminDb.getLogs().slice(0, 10),
    });
  } catch (err) {
    console.error('[Admin] Overview error:', err);
    return res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

// Separate Admin Database: Complete Item Archive (ALL lost, found, returned, deleted, flagged items)
router.get('/reports', requirePermission('manageReports'), async (_req, res) => {
  const adminDb = getAdminDb();
  return res.json({ reports: adminDb.getItemArchive() });
});

router.patch('/reports/:id/status', requirePermission('manageReports'), async (req, res) => {
  try {
    const { status, reason = '' } = req.body || {};
    if (!['active', 'flagged', 'removed', 'returned', 'found_resolved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }
    const db = getDb();
    const adminDb = getAdminDb();
    const archived = adminDb.getItemArchive().find((i) => i.id === req.params.id);
    if (!archived) return res.status(404).json({ error: 'Report not found in Admin DB.' });

    const now = new Date().toISOString();
    const patch = {
      status,
      flagReason: reason || archived.flagReason || '',
      returnedAt: ['returned', 'found_resolved'].includes(status) ? now : archived.returnedAt,
      updatedAt: now,
    };

    const existingActive = await db.findOne('items', { id: req.params.id });
    if (existingActive) {
      await db.updateOne('items', { id: req.params.id }, patch);
    } else if (status === 'active') {
      // Restore previously deleted/archived item back into active user DB!
      await db.insert('items', { ...archived, ...patch, imageFeatures: null });
    }

    adminDb.syncItemArchive({ ...archived, ...patch }, { archiveReason: reason || `Admin set status to ${status}` });
    await recordAdminLog(
      req.user,
      `REPORT_${status.toUpperCase()}`,
      'item',
      archived.id,
      `Changed "${archived.title}" status from ${archived.status} to ${status}.${reason ? ` Reason: ${reason}` : ''}`
    );

    return res.json({ report: { ...archived, ...patch } });
  } catch (err) {
    console.error('[Admin] Report status error:', err);
    return res.status(500).json({ error: 'Failed to update report status.' });
  }
});

// Separate Admin Database: Full user details & moderation controls
router.get('/users', requirePermission('manageUsers'), async (_req, res) => {
  const db = getDb();
  const adminDb = getAdminDb();
  const [liveUsers, archive] = await Promise.all([db.find('users'), Promise.resolve(adminDb.getItemArchive())]);
  const recordsMap = Object.fromEntries(adminDb.getUserRecords().map((r) => [r.userId, r]));

  const reportStats = {};
  for (const i of archive) {
    if (!reportStats[i.userId]) reportStats[i.userId] = { total: 0, lost: 0, found: 0 };
    reportStats[i.userId].total += 1;
    if (i.type === 'lost') reportStats[i.userId].lost += 1;
    if (i.type === 'found') reportStats[i.userId].found += 1;
  }

  const enriched = liveUsers
    .map((u) => {
      const rec = recordsMap[u.id] || {};
      const st = reportStats[u.id] || { total: 0, lost: 0, found: 0 };
      return {
        ...sanitizeUser(u),
        reportCount: st.total,
        lostCount: st.lost,
        foundCount: st.found,
        warnings: rec.warnings || [],
        suspensionReason: rec.suspensionReason || '',
        lastLoginAt: rec.lastLoginAt || u.createdAt,
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return res.json({ users: enriched });
});

router.patch('/users/:id/status', requirePermission('manageUsers'), async (req, res) => {
  const { status, reason = '' } = req.body || {};
  if (!['active', 'suspended'].includes(status)) {
    return res.status(400).json({ error: 'Status must be "active" or "suspended".' });
  }
  const db = getDb();
  const adminDb = getAdminDb();
  const target = await db.findOne('users', { id: req.params.id });
  if (!target) return res.status(404).json({ error: 'User not found.' });

  const updated = await db.updateOne('users', { id: target.id }, { status });
  adminDb.syncUserRecord(updated, { suspensionReason: status === 'suspended' ? reason : '' });
  await recordAdminLog(
    req.user,
    `USER_${status.toUpperCase()}`,
    'user',
    target.id,
    `${status === 'suspended' ? 'Suspended' : 'Reactivated'} ${target.name} (${target.phone || target.email}).${reason ? ` Reason: ${reason}` : ''}`
  );
  return res.json({ user: sanitizeUser(updated) });
});

router.post('/users/:id/warn', requirePermission('manageUsers'), async (req, res) => {
  const { message } = req.body || {};
  if (!message?.trim()) return res.status(400).json({ error: 'Warning message is required.' });
  const db = getDb();
  const adminDb = getAdminDb();
  const target = await db.findOne('users', { id: req.params.id });
  if (!target) return res.status(404).json({ error: 'User not found.' });

  adminDb.syncUserRecord(target);
  const warning = adminDb.addUserWarning(target.id, message.trim(), req.user.name);
  await sendUserNotification({
    userId: target.id,
    type: 'admin',
    title: 'Warning from FOUNDIT! Administration',
    body: message.trim(),
    link: '/profile',
  });
  await recordAdminLog(req.user, 'USER_WARNED', 'user', target.id, `Warned ${target.name}: "${message.trim()}"`);
  return res.json({ warning });
});

router.delete('/users/:id', requirePermission('manageUsers'), async (req, res) => {
  const db = getDb();
  const adminDb = getAdminDb();
  const target = await db.findOne('users', { id: req.params.id });
  if (!target) return res.status(404).json({ error: 'User not found.' });

  await db.deleteOne('users', { id: target.id });
  adminDb.syncUserRecord({ ...target, status: 'deleted' }, { suspensionReason: 'Account deleted by admin' });
  await recordAdminLog(req.user, 'USER_DELETED', 'user', target.id, `Deleted user account ${target.name} (${target.phone || target.email}).`);
  return res.json({ success: true });
});

// Authorized Admins (STRICT MAX 4 SEATS: 1 Super Admin + up to 3 added by Super Admin ONLY)
router.get('/admins', (_req, res) => {
  const adminDb = getAdminDb();
  return res.json({
    admins: adminDb.getAdmins().map(sanitizeUser),
    maxAdmins: config.maxAdmins,
  });
});

router.post('/admins', async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only the Super Administrator (owner) can add administrator accounts.' });
  }
  try {
    const { name, email = '', phone = '', password, permissions = {} } = req.body || {};
    if (!name?.trim() || (!email?.trim() && !phone?.trim()) || !password || password.length < 8) {
      return res.status(400).json({ error: 'Name, email or mobile number, and password (8+ chars) are required.' });
    }
    const adminDb = getAdminDb();
    const currentAdmins = adminDb.getAdmins();
    if (currentAdmins.length >= config.maxAdmins) {
      return res.status(400).json({
        error: `Maximum limit of ${config.maxAdmins} authorized admins reached (1 Super Admin + 3 added admins). Remove an admin to add a new one.`,
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone ? normalizePhone(phone) : '';
    if (normalizedEmail && adminDb.findAdminByIdentifier(normalizedEmail)) {
      return res.status(409).json({ error: 'An admin with this email already exists.' });
    }
    if (normalizedPhone && adminDb.findAdminByIdentifier(normalizedPhone)) {
      return res.status(409).json({ error: 'An admin with this mobile number already exists.' });
    }

    const admin = {
      id: `u-admin-${uuidv4().slice(0, 6)}`,
      name: name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      phoneVerified: Boolean(normalizedPhone),
      passwordHash: await bcrypt.hash(password, 10),
      organization: 'FOUNDIT! Authorized Admin',
      avatarColor: '#0D9488',
      role: 'admin',
      adminPermissions: {
        manageReports: permissions.manageReports !== false,
        manageUsers: Boolean(permissions.manageUsers),
        viewLogs: permissions.viewLogs !== false,
        viewAnalytics: permissions.viewAnalytics !== false,
        manageSettings: Boolean(permissions.manageSettings),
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

    adminDb.upsertAdmin(admin);
    await recordAdminLog(
      req.user,
      'ADMIN_CREATED',
      'admin',
      admin.id,
      `Added authorized admin ${admin.name} (${admin.email || admin.phone}) — ${currentAdmins.length + 1}/${config.maxAdmins} seats used.`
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
  const adminDb = getAdminDb();
  const target = adminDb.findAdminById(req.params.id);
  if (!target || target.role !== 'admin') {
    return res.status(404).json({ error: 'Admin account not found.' });
  }
  const updated = adminDb.updateAdmin(target.id, {
    adminPermissions: {
      manageReports: Boolean(req.body?.manageReports),
      manageUsers: Boolean(req.body?.manageUsers),
      viewLogs: Boolean(req.body?.viewLogs),
      viewAnalytics: Boolean(req.body?.viewAnalytics),
      manageSettings: Boolean(req.body?.manageSettings),
      manageAdmins: false,
    },
  });
  await recordAdminLog(req.user, 'ADMIN_PERMISSIONS_UPDATED', 'admin', target.id, `Updated RBAC permissions for ${target.name}.`);
  return res.json({ admin: sanitizeUser(updated) });
});

router.delete('/admins/:id', async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only the Super Administrator can remove administrators.' });
  }
  const adminDb = getAdminDb();
  const target = adminDb.findAdminById(req.params.id);
  if (!target || target.role !== 'admin') {
    return res.status(404).json({ error: 'Removable admin account not found.' });
  }
  adminDb.deleteAdmin(target.id);
  await recordAdminLog(req.user, 'ADMIN_REMOVED', 'admin', target.id, `Removed authorized admin ${target.name}.`);
  return res.json({ success: true });
});

// Global Platform Settings (admin can control ALL settings live!)
router.get('/settings', (_req, res) => {
  const adminDb = getAdminDb();
  return res.json({
    settings: adminDb.getSettings(),
    smsStatus: getSmsGatewayStatus(),
  });
});

router.put('/settings', requirePermission('manageSettings'), async (req, res) => {
  const adminDb = getAdminDb();
  const updated = adminDb.updateSettings(req.body || {});
  await recordAdminLog(req.user, 'SETTINGS_UPDATED', 'settings', 'global', 'Updated global platform settings.');
  return res.json({ settings: updated });
});

// Immutable Audit / Activity Logs
router.get('/logs', requirePermission('viewLogs'), (_req, res) => {
  return res.json({ logs: getAdminDb().getLogs() });
});

export default router;
