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
  const hasSuperAdmin = existingAdmins.some((a) => a.role === 'super_admin');

  if (!hasSuperAdmin) {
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
  }
}
