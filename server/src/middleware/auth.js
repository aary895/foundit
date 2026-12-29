import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { getDb } from '../db/index.js';

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: '7d' });
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Authentication required.' });

    const payload = jwt.verify(token, config.jwtSecret);
    const db = getDb();
    const user = await db.findOne('users', { id: payload.sub });
    if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (token) {
      const payload = jwt.verify(token, config.jwtSecret);
      const db = getDb();
      const user = await db.findOne('users', { id: payload.sub });
      if (user && user.status === 'active') req.user = user;
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || !['admin', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Administrator access required.' });
  }
  next();
}

export function requirePermission(permissionKey) {
  return (req, res, next) => {
    if (!req.user || !['admin', 'super_admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Administrator access required.' });
    }
    if (req.user.role === 'super_admin') return next();
    if (!req.user.adminPermissions?.[permissionKey]) {
      return res.status(403).json({ error: `Missing admin permission: ${permissionKey}` });
    }
    next();
  };
}

export async function recordAdminLog(actor, action, targetType, targetId, details) {
  const db = getDb();
  const entry = {
    id: `log-${uuidv4().slice(0, 8)}`,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    details,
    createdAt: new Date().toISOString(),
  };
  await db.insert('adminLogs', entry);
  return entry;
}
