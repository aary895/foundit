import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { getAdminDb } from '../db/adminStore.js';
import { requireAuth, sanitizeUser, signToken } from '../middleware/auth.js';
import {
  generateOtpCode,
  getSmsGatewayStatus,
  hashOtp,
  normalizePhone,
  sendRealSmsOtp,
} from '../services/smsOtpService.js';

const router = express.Router();
const AVATAR_COLORS = ['#0D9488', '#0F2537', '#EA580C', '#0284C7', '#7C3AED', '#059669', '#D97706'];

function findUserByEmailOrPhone(users, identifier) {
  const raw = String(identifier || '').trim();
  const lower = raw.toLowerCase();
  const digits = raw.replace(/\D/g, '').slice(-10);
  return users.find((u) => {
    if (u.email && u.email.toLowerCase() === lower) return true;
    if (digits && digits.length >= 10) {
      const uDigits = String(u.phone || '').replace(/\D/g, '').slice(-10);
      if (uDigits === digits) return true;
    }
    return false;
  });
}

function validateStrongPassword(password) {
  if (!password || password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include both letters and at least one number.';
  }
  return null;
}

// Public settings consumed by Login page & App shell
router.get('/public-settings', (_req, res) => {
  const adminDb = getAdminDb();
  const s = adminDb.getSettings();
  const sms = getSmsGatewayStatus();
  return res.json({
    allowRegistrations: s.allowRegistrations,
    requireOtpOnSignup: s.requireOtpOnSignup,
    allowPhotoFreeLostSearch: s.allowPhotoFreeLostSearch,
    autoBlurSensitiveItems: s.autoBlurSensitiveItems,
    maintenanceMode: s.maintenanceMode,
    platformAnnouncement: s.platformAnnouncement,
    contactEmail: s.contactEmail,
    showAds: s.showAds,
    maxUploadSizeMb: s.maxUploadSizeMb,
    otpExpiryMinutes: s.otpExpiryMinutes,
    smsConfigured: sms.configured,
    smsProvider: sms.provider,
  });
});

// Send real SMS OTP to user's mobile number (NO demo/test OTP!)
router.post('/send-otp', async (req, res) => {
  try {
    const { phone, purpose = 'signup' } = req.body || {};
    if (!['signup', 'reset'].includes(purpose)) {
      return res.status(400).json({ error: 'Invalid OTP purpose.' });
    }
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return res.status(400).json({ error: 'Please enter a valid mobile number (10+ digits).' });
    }

    const db = getDb();
    const adminDb = getAdminDb();
    const users = await db.find('users');
    const existingUser = findUserByEmailOrPhone(users, normalizedPhone);

    if (purpose === 'signup' && existingUser) {
      return res.status(409).json({ error: 'This mobile number is already registered. Please sign in.' });
    }
    if (purpose === 'reset' && !existingUser) {
      const existingAdmin = adminDb.findAdminByIdentifier(normalizedPhone);
      if (!existingAdmin) {
        return res.status(404).json({ error: 'No account found with this mobile number.' });
      }
    }

    // Cooldown: 60 seconds between resend requests
    const prev = adminDb.findOtpSession(normalizedPhone, purpose);
    if (prev && Date.now() - new Date(prev.sentAt).getTime() < 60000) {
      const waitSec = Math.ceil((60000 - (Date.now() - new Date(prev.sentAt).getTime())) / 1000);
      return res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
    }

    const settings = adminDb.getSettings();
    const expiryMinutes = settings.otpExpiryMinutes || 10;
    const otp = generateOtpCode();

    // Send real SMS FIRST — if gateway is not configured, fail honestly with 503 (never show OTP)
    const smsResult = await sendRealSmsOtp(normalizedPhone, otp, expiryMinutes);

    adminDb.saveOtpSession({
      id: `otp-${uuidv4().slice(0, 8)}`,
      phone: normalizedPhone,
      purpose,
      otpHash: hashOtp(otp, normalizedPhone),
      attempts: 0,
      verified: false,
      sentAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + expiryMinutes * 60000).toISOString(),
    });

    return res.json({
      sent: true,
      phone: normalizedPhone,
      provider: smsResult.provider,
      expiresInMinutes: expiryMinutes,
      message: `A 6-digit OTP has been sent via SMS to ${normalizedPhone}.`,
    });
  } catch (err) {
    console.error('[OTP] Send error:', err.message);
    return res.status(err.statusCode || 500).json({ error: err.message || 'Failed to send SMS OTP.' });
  }
});

// Verify 6-digit SMS OTP code
router.post('/verify-otp', (req, res) => {
  try {
    const { phone, otp, purpose = 'signup' } = req.body || {};
    const normalizedPhone = normalizePhone(phone);
    const code = String(otp || '').trim();
    if (!normalizedPhone || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Enter a valid mobile number and 6-digit OTP.' });
    }

    const adminDb = getAdminDb();
    const session = adminDb.findOtpSession(normalizedPhone, purpose);
    if (!session) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
    }
    if (Date.now() > new Date(session.expiresAt).getTime()) {
      adminDb.deleteOtpSession(session.id);
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }
    if (session.attempts >= 5) {
      adminDb.deleteOtpSession(session.id);
      return res.status(429).json({ error: 'Too many incorrect attempts. Request a new OTP.' });
    }

    if (hashOtp(code, normalizedPhone) !== session.otpHash) {
      adminDb.updateOtpSession(session.id, { attempts: session.attempts + 1 });
      return res.status(400).json({ error: 'Incorrect OTP code. Please check your SMS and try again.' });
    }

    adminDb.updateOtpSession(session.id, { verified: true });
    const otpVerificationToken = jwt.sign(
      { phone: normalizedPhone, purpose, sessionId: session.id },
      config.jwtSecret,
      { expiresIn: '20m' }
    );

    return res.json({
      verified: true,
      phone: normalizedPhone,
      otpVerificationToken,
    });
  } catch (err) {
    console.error('[OTP] Verify error:', err);
    return res.status(500).json({ error: 'OTP verification failed.' });
  }
});

// Register new user with mobile OTP verification + password creation
router.post('/register', async (req, res) => {
  try {
    const adminDb = getAdminDb();
    const settings = adminDb.getSettings();
    if (!settings.allowRegistrations) {
      return res.status(403).json({ error: 'New user registrations are currently paused by the administrator.' });
    }

    const {
      name,
      phone,
      email = '',
      password,
      confirmPassword,
      organization = '',
      otpVerificationToken = '',
    } = req.body || {};

    if (!name?.trim()) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return res.status(400).json({ error: 'A valid mobile number is required.' });
    }

    const pwdError = validateStrongPassword(password);
    if (pwdError) return res.status(400).json({ error: pwdError });
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    let phoneVerified = false;
    if (settings.requireOtpOnSignup) {
      if (!otpVerificationToken) {
        return res.status(400).json({ error: 'Please verify your mobile number with SMS OTP before creating your account.' });
      }
      try {
        const decoded = jwt.verify(otpVerificationToken, config.jwtSecret);
        if (decoded.phone !== normalizedPhone || decoded.purpose !== 'signup') {
          return res.status(400).json({ error: 'OTP verification does not match this mobile number.' });
        }
        adminDb.deleteOtpSession(decoded.sessionId);
        phoneVerified = true;
      } catch {
        return res.status(400).json({ error: 'OTP verification expired. Please verify your mobile number again.' });
      }
    }

    const db = getDb();
    const users = await db.find('users');
    if (findUserByEmailOrPhone(users, normalizedPhone) || adminDb.findAdminByIdentifier(normalizedPhone)) {
      return res.status(409).json({ error: 'An account with this mobile number already exists.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail) {
      if (findUserByEmailOrPhone(users, normalizedEmail) || adminDb.findAdminByIdentifier(normalizedEmail)) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();
    const user = {
      id: `u-${uuidv4().slice(0, 8)}`,
      name: name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      phoneVerified,
      passwordHash,
      organization: organization.trim(),
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      role: 'user',
      adminPermissions: {
        manageReports: false,
        manageUsers: false,
        viewLogs: false,
        viewAnalytics: false,
        manageSettings: false,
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
      createdAt: now,
    };

    await db.insert('users', user);
    // Mirror user record into separate Admin Database
    adminDb.syncUserRecord(user, { lastLoginAt: now });
    adminDb.addLog(user, 'USER_REGISTERED', 'user', user.id, `New user registered via mobile ${normalizedPhone}.`);

    const token = signToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    return res.status(500).json({ error: 'Failed to create account.' });
  }
});

// Login via Email OR Mobile Number + Password
router.post('/login', async (req, res) => {
  try {
    const { identifier, email, password } = req.body || {};
    const loginId = String(identifier || email || '').trim();
    if (!loginId || !password) {
      return res.status(400).json({ error: 'Enter your mobile number or email and password.' });
    }

    const adminDb = getAdminDb();
    let user = adminDb.findAdminByIdentifier(loginId);
    let isAdminAccount = Boolean(user);

    if (!user) {
      const db = getDb();
      const users = await db.find('users');
      user = findUserByEmailOrPhone(users, loginId);
    }

    if (!user) return res.status(401).json({ error: 'Invalid mobile/email or password.' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid mobile/email or password.' });

    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
    }

    if (!isAdminAccount) {
      adminDb.syncUserRecord(user, { lastLoginAt: new Date().toISOString() });
    }

    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ error: 'Failed to sign in.' });
  }
});

// Reset password using verified mobile SMS OTP
router.post('/reset-password', async (req, res) => {
  try {
    const { phone, newPassword, confirmPassword, otpVerificationToken } = req.body || {};
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone || !otpVerificationToken) {
      return res.status(400).json({ error: 'Verified mobile OTP is required.' });
    }
    const pwdError = validateStrongPassword(newPassword);
    if (pwdError) return res.status(400).json({ error: pwdError });
    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(otpVerificationToken, config.jwtSecret);
    } catch {
      return res.status(400).json({ error: 'OTP verification expired. Please request a new OTP.' });
    }
    if (decoded.phone !== normalizedPhone || decoded.purpose !== 'reset') {
      return res.status(400).json({ error: 'OTP verification mismatch.' });
    }

    const adminDb = getAdminDb();
    const passwordHash = await bcrypt.hash(newPassword, 10);

    const admin = adminDb.findAdminByIdentifier(normalizedPhone);
    if (admin) {
      adminDb.updateAdmin(admin.id, { passwordHash });
      adminDb.deleteOtpSession(decoded.sessionId);
      adminDb.addLog(admin, 'PASSWORD_RESET', 'admin', admin.id, 'Admin reset password via mobile OTP.');
      return res.json({ success: true, message: 'Password updated! You can now sign in.' });
    }

    const db = getDb();
    const users = await db.find('users');
    const user = findUserByEmailOrPhone(users, normalizedPhone);
    if (!user) return res.status(404).json({ error: 'Account not found.' });

    await db.updateOne('users', { id: user.id }, { passwordHash });
    adminDb.deleteOtpSession(decoded.sessionId);
    return res.json({ success: true, message: 'Password updated! You can now sign in.' });
  } catch (err) {
    console.error('[Auth] Reset password error:', err);
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { name, email, phone, organization, privacy } = req.body || {};
    const adminDb = getAdminDb();
    const patch = {};
    if (typeof name === 'string' && name.trim()) patch.name = name.trim();
    if (typeof email === 'string') patch.email = email.trim().toLowerCase();
    if (typeof phone === 'string' && phone.trim()) {
      const normalized = normalizePhone(phone);
      if (normalized) patch.phone = normalized;
    }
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

    if (['admin', 'super_admin'].includes(req.user.role)) {
      const updated = adminDb.updateAdmin(req.user.id, patch);
      return res.json({ user: sanitizeUser(updated) });
    }

    const db = getDb();
    const updated = await db.updateOne('users', { id: req.user.id }, patch);
    if (updated) adminDb.syncUserRecord(updated);
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error('[Auth] Profile update error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

export default router;
