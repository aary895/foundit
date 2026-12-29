import express from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/index.js';
import { requireAuth, sanitizeUser, signToken } from '../middleware/auth.js';

const router = express.Router();
const AVATAR_COLORS = ['#0D9488', '#0F2537', '#EA580C', '#0284C7', '#7C3AED', '#059669', '#D97706'];

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone = '', organization = '' } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
    }
    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await db.findOne('users', { email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = {
      id: `u-${uuidv4().slice(0, 8)}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      phone: phone.trim(),
      organization: organization.trim(),
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      role: 'user',
      adminPermissions: {
        manageReports: false,
        manageUsers: false,
        viewLogs: false,
        viewAnalytics: false,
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

    await db.insert('users', user);
    const token = signToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    return res.status(500).json({ error: 'Failed to create account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const db = getDb();
    const user = await db.findOne('users', { email: email.trim().toLowerCase() });
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid email or password.' });
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Your account is currently suspended. Contact platform support.' });
    }

    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ error: 'Failed to sign in.' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { name, phone, organization, privacy } = req.body || {};
    const db = getDb();
    const patch = {};
    if (typeof name === 'string' && name.trim()) patch.name = name.trim();
    if (typeof phone === 'string') patch.phone = phone.trim();
    if (typeof organization === 'string') patch.organization = organization.trim();
    if (privacy && typeof privacy === 'object') {
      patch.privacy = {
        ...req.user.privacy,
        shareEmail: Boolean(privacy.shareEmail ?? req.user.privacy?.shareEmail),
        sharePhone: Boolean(privacy.sharePhone ?? req.user.privacy?.sharePhone),
        showApproximateLocation: Boolean(privacy.showApproximateLocation ?? req.user.privacy?.showApproximateLocation),
        emailNotifications: Boolean(privacy.emailNotifications ?? req.user.privacy?.emailNotifications),
        matchNotifications: Boolean(privacy.matchNotifications ?? req.user.privacy?.matchNotifications),
        pushNotifications: Boolean(privacy.pushNotifications ?? req.user.privacy?.pushNotifications),
      };
    }

    const updated = await db.updateOne('users', { id: req.user.id }, patch);
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error('[Auth] Profile update error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

export default router;
