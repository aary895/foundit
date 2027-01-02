import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { getAdminDb } from './adminStore.js';
import { ensureSeedAssets } from './seedAssets.js';

/**
 * Clean production seed:
 * - ZERO demo users
 * - ZERO demo items
 * - Ensures exactly 1 Super Admin (the owner) exists in the SEPARATE Admin DB.
 *   Super Admin can add up to 3 additional admins inside the Admin Panel (4 max total).
 */
export async function seedIfEmpty() {
  ensureSeedAssets();
  const adminDb = getAdminDb();
  const existingAdmins = adminDb.getAdmins();
  const existingSuper = existingAdmins.find((a) => a.role === 'super_admin');

  if (!existingSuper) {
    const passwordHash = await bcrypt.hash(config.superAdmin.password, 10);
    const now = new Date().toISOString();
    const superAdmin = {
      id: 'u-super-admin',
      name: config.superAdmin.name,
      email: config.superAdmin.email,
      phone: config.superAdmin.phone,
      passwordHash,
      organization: 'FOUNDIT! Owner',
      avatarColor: '#0F2537',
      role: 'super_admin',
      adminPermissions: {
        manageReports: true,
        manageUsers: true,
        viewLogs: true,
        viewAnalytics: true,
        manageSettings: true,
        manageAdmins: true,
      },
      privacy: {
        shareEmail: false,
        sharePhone: false,
        showApproximateLocation: true,
        emailNotifications: true,
        matchNotifications: true,
        pushNotifications: true,
      },
      phoneVerified: true,
      status: 'active',
      createdAt: now,
    };
    adminDb.upsertAdmin(superAdmin);
    adminDb.addLog(
      superAdmin,
      'SUPER_ADMIN_INITIALIZED',
      'system',
      superAdmin.id,
      `Initialized Super Admin seat (1/${config.maxAdmins} authorized admin seats used). Demo accounts disabled.`
    );
    console.log(`[SEED] Initialized 1 Super Admin (${superAdmin.email}) in separate Admin DB. 0 demo accounts.`);
  } else if (existingSuper.email !== config.superAdmin.email || existingSuper.phone !== config.superAdmin.phone || existingSuper.name !== config.superAdmin.name) {
    const patch = {
      name: config.superAdmin.name,
      email: config.superAdmin.email,
      phone: config.superAdmin.phone,
    };
    if (process.env.SUPER_ADMIN_PASSWORD) {
      patch.passwordHash = await bcrypt.hash(process.env.SUPER_ADMIN_PASSWORD, 10);
    }
    adminDb.updateAdmin(existingSuper.id, patch);
    adminDb.addLog(
      { ...existingSuper, ...patch },
      'SUPER_ADMIN_UPDATED',
      'admin',
      existingSuper.id,
      `Synced Super Admin owner details (${patch.email} / ${patch.phone}).`
    );
    console.log(`[SEED] Updated Super Admin owner details to ${patch.email} / ${patch.phone}.`);
  }
}
