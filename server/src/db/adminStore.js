import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';

export const DEFAULT_PLATFORM_SETTINGS = {
  allowRegistrations: true,
  requireOtpOnSignup: true,
  allowPhotoFreeLostSearch: true,
  autoBlurSensitiveItems: true,
  maintenanceMode: false,
  platformAnnouncement: '',
  contactEmail: 'support@foundit.app',
  showAds: false,
  maxUploadSizeMb: 6,
  otpExpiryMinutes: 10,
};

/**
 * Separate Administrative Database (foundit-admin-db.json)
 * Isolated from the regular user-facing database so administrators keep
 * full historical records, user moderation history, audit logs, OTP hashes,
 * authorized admin seats (max 4), and live global platform settings.
 */
class AdminStore {
  constructor() {
    this.mode = 'separate-admin-json';
    this.filePath = path.join(config.dataDir, 'foundit-admin-db.json');
    this.data = {
      admins: [],
      userRecords: [],
      itemArchive: [],
      settings: { ...DEFAULT_PLATFORM_SETTINGS },
      logs: [],
      otpSessions: [],
    };
    this._ensureLoaded();
  }

  _ensureLoaded() {
    fs.mkdirSync(config.dataDir, { recursive: true });
    if (fs.existsSync(this.filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        this.data = {
          admins: Array.isArray(parsed.admins) ? parsed.admins : [],
          userRecords: Array.isArray(parsed.userRecords) ? parsed.userRecords : [],
          itemArchive: Array.isArray(parsed.itemArchive) ? parsed.itemArchive : [],
          settings: { ...DEFAULT_PLATFORM_SETTINGS, ...(parsed.settings || {}) },
          logs: Array.isArray(parsed.logs) ? parsed.logs : [],
          otpSessions: Array.isArray(parsed.otpSessions) ? parsed.otpSessions : [],
        };
      } catch (err) {
        console.error('[AdminDB] Failed to load separate admin DB, starting clean:', err.message);
      }
    } else {
      this._persist();
    }
  }

  _persist() {
    fs.mkdirSync(config.dataDir, { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  // ---- Admins (max 4: 1 super_admin + up to 3 admins) ----
  getAdmins() {
    return this.data.admins.map((a) => structuredClone(a));
  }

  findAdminById(id) {
    const a = this.data.admins.find((x) => x.id === id);
    return a ? structuredClone(a) : null;
  }

  findAdminByIdentifier(identifier) {
    const raw = String(identifier || '').trim();
    const lower = raw.toLowerCase();
    const digits = raw.replace(/\D/g, '').slice(-10);
    const a = this.data.admins.find((x) => {
      if (x.email?.toLowerCase() === lower) return true;
      if (digits && digits.length >= 10) {
        const phoneDigits = String(x.phone || '').replace(/\D/g, '').slice(-10);
        if (phoneDigits === digits) return true;
      }
      return false;
    });
    return a ? structuredClone(a) : null;
  }

  upsertAdmin(admin) {
    const idx = this.data.admins.findIndex((a) => a.id === admin.id);
    if (idx === -1) this.data.admins.push(structuredClone(admin));
    else this.data.admins[idx] = { ...this.data.admins[idx], ...structuredClone(admin) };
    this._persist();
    return structuredClone(admin);
  }

  updateAdmin(id, patch) {
    const idx = this.data.admins.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    this.data.admins[idx] = { ...this.data.admins[idx], ...structuredClone(patch) };
    this._persist();
    return structuredClone(this.data.admins[idx]);
  }

  deleteAdmin(id) {
    const idx = this.data.admins.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    this.data.admins.splice(idx, 1);
    this._persist();
    return true;
  }

  // ---- Separate User Registry & Moderation Records ----
  getUserRecords() {
    return this.data.userRecords.map((u) => structuredClone(u));
  }

  syncUserRecord(user, extra = {}) {
    const idx = this.data.userRecords.findIndex((u) => u.userId === user.id);
    const now = new Date().toISOString();
    if (idx === -1) {
      this.data.userRecords.push({
        userId: user.id,
        name: user.name,
        email: user.email || '',
        phone: user.phone || '',
        organization: user.organization || '',
        role: user.role || 'user',
        status: user.status || 'active',
        phoneVerified: Boolean(user.phoneVerified),
        warnings: [],
        adminNotes: '',
        suspensionReason: '',
        lastLoginAt: extra.lastLoginAt || now,
        createdAt: user.createdAt || now,
        updatedAt: now,
        ...extra,
      });
    } else {
      this.data.userRecords[idx] = {
        ...this.data.userRecords[idx],
        name: user.name ?? this.data.userRecords[idx].name,
        email: user.email ?? this.data.userRecords[idx].email,
        phone: user.phone ?? this.data.userRecords[idx].phone,
        organization: user.organization ?? this.data.userRecords[idx].organization,
        status: user.status ?? this.data.userRecords[idx].status,
        phoneVerified: user.phoneVerified ?? this.data.userRecords[idx].phoneVerified,
        updatedAt: now,
        ...extra,
      };
    }
    this._persist();
  }

  addUserWarning(userId, message, actorName) {
    const idx = this.data.userRecords.findIndex((u) => u.userId === userId);
    if (idx === -1) return null;
    const warning = {
      id: `warn-${uuidv4().slice(0, 8)}`,
      message,
      issuedBy: actorName,
      createdAt: new Date().toISOString(),
    };
    this.data.userRecords[idx].warnings = [...(this.data.userRecords[idx].warnings || []), warning];
    this.data.userRecords[idx].updatedAt = new Date().toISOString();
    this._persist();
    return warning;
  }

  // ---- Separate Item Archive (tracks ALL items including deleted/found/returned) ----
  getItemArchive() {
    return this.data.itemArchive
      .map((i) => structuredClone(i))
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  }

  syncItemArchive(item, extra = {}) {
    if (!item?.id) return;
    const { imageFeatures, ...safe } = item;
    const idx = this.data.itemArchive.findIndex((x) => x.id === item.id);
    const now = new Date().toISOString();
    if (idx === -1) {
      this.data.itemArchive.push({
        ...structuredClone(safe),
        archiveReason: extra.archiveReason || '',
        archivedAt: extra.archivedAt || null,
        updatedAt: now,
        ...extra,
      });
    } else {
      this.data.itemArchive[idx] = {
        ...this.data.itemArchive[idx],
        ...structuredClone(safe),
        updatedAt: now,
        ...extra,
      };
    }
    this._persist();
  }

  // ---- Global Platform Settings ----
  getSettings() {
    return { ...DEFAULT_PLATFORM_SETTINGS, ...(this.data.settings || {}) };
  }

  updateSettings(patch = {}) {
    const next = { ...this.getSettings() };
    const boolKeys = [
      'allowRegistrations',
      'requireOtpOnSignup',
      'allowPhotoFreeLostSearch',
      'autoBlurSensitiveItems',
      'maintenanceMode',
      'showAds',
    ];
    for (const k of boolKeys) {
      if (k in patch) next[k] = Boolean(patch[k]);
    }
    if ('platformAnnouncement' in patch) next.platformAnnouncement = String(patch.platformAnnouncement || '').slice(0, 280);
    if ('contactEmail' in patch) next.contactEmail = String(patch.contactEmail || '').trim();
    if ('maxUploadSizeMb' in patch) next.maxUploadSizeMb = Math.max(1, Math.min(20, Number(patch.maxUploadSizeMb) || 6));
    if ('otpExpiryMinutes' in patch) next.otpExpiryMinutes = Math.max(2, Math.min(30, Number(patch.otpExpiryMinutes) || 10));
    this.data.settings = next;
    this._persist();
    return { ...next };
  }

  // ---- Audit Logs ----
  getLogs() {
    return this.data.logs
      .map((l) => structuredClone(l))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  addLog(actor, action, targetType, targetId, details) {
    const entry = {
      id: `log-${uuidv4().slice(0, 8)}`,
      actorId: actor?.id || 'system',
      actorName: actor?.name || 'System',
      actorRole: actor?.role || 'system',
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    };
    this.data.logs.push(entry);
    this._persist();
    return entry;
  }

  // ---- Hashed Mobile OTP Sessions ----
  saveOtpSession(session) {
    // Replace any previous pending session for same phone + purpose
    this.data.otpSessions = this.data.otpSessions.filter(
      (s) => !(s.phone === session.phone && s.purpose === session.purpose)
    );
    this.data.otpSessions.push(structuredClone(session));
    this._persist();
    return structuredClone(session);
  }

  findOtpSession(phone, purpose) {
    const s = this.data.otpSessions.find((x) => x.phone === phone && x.purpose === purpose);
    return s ? structuredClone(s) : null;
  }

  updateOtpSession(id, patch) {
    const idx = this.data.otpSessions.findIndex((x) => x.id === id);
    if (idx === -1) return null;
    this.data.otpSessions[idx] = { ...this.data.otpSessions[idx], ...patch };
    this._persist();
    return structuredClone(this.data.otpSessions[idx]);
  }

  deleteOtpSession(id) {
    this.data.otpSessions = this.data.otpSessions.filter((x) => x.id !== id);
    this._persist();
  }
}

let adminStoreInstance = null;

export function getAdminDb() {
  if (!adminStoreInstance) {
    adminStoreInstance = new AdminStore();
  }
  return adminStoreInstance;
}
