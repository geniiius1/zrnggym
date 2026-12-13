import { Router } from 'express';
import { DEMO_MODE } from '../config';
import { getDb, getIntakeQuestions, getSetting, setSetting } from '../db/database';
import { assignOrphanSeededRecords, seedKurdishSamplePlayers, seedLibraryData } from '../db/seed';
import {
  clearSession,
  createSessionForAdmin,
  hashPassword,
  requireAuth,
  resolveSessionAdmin,
  verifyPassword,
} from '../middleware/auth';
import { cleanString } from '../utils/validation';

const router = Router();

function getPublicGymInfo() {
  const db = getDb();
  return {
    gymName: getSetting(db, 'gym_name', 'ZRNG GYM'),
    gymTagline: getSetting(db, 'gym_tagline', 'Performance Coaching & Nutrition Lab'),
    gymPhone: getSetting(db, 'gym_phone', ''),
    gymSocial: getSetting(db, 'gym_social', '@zrnggym'),
    gymAddress: getSetting(db, 'gym_address', ''),
  };
}

// Public status endpoint used on boot to determine Setup vs Login vs Authenticated
router.get('/status', (req, res) => {
  const db = getDb();
  const adminCount = (db.prepare('SELECT COUNT(*) AS cnt FROM admins').get() as { cnt: number }).cnt;
  const currentAdmin = resolveSessionAdmin(req);
  res.json({
    needsSetup: adminCount === 0,
    demoMode: DEMO_MODE,
    admin: currentAdmin,
    gym: getPublicGymInfo(),
    intakeQuestions: currentAdmin ? getIntakeQuestions(db) : [],
  });
});

// First-time Gym Owner setup (only allowed when 0 admins exist)
router.post('/setup', (req, res) => {
  const db = getDb();
  const adminCount = (db.prepare('SELECT COUNT(*) AS cnt FROM admins').get() as { cnt: number }).cnt;
  if (adminCount > 0) {
    res.status(409).json({ error: 'System is already initialized. Please sign in.' });
    return;
  }

  const fullName = cleanString(req.body?.fullName, 100);
  const username = cleanString(req.body?.username, 60).toLowerCase();
  const email = cleanString(req.body?.email, 120);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const gymName = cleanString(req.body?.gymName, 100) || 'ZRNG GYM';
  const gymTagline = cleanString(req.body?.gymTagline, 160) || 'Performance Coaching & Nutrition Lab';
  const includeStarterLibrary = req.body?.includeStarterLibrary !== false;

  if (!fullName || !username || password.length < 6) {
    res.status(400).json({
      error: 'Full name, username, and a password of at least 6 characters are required.',
    });
    return;
  }

  if (!/^[a-z0-9._-]+$/.test(username)) {
    res.status(400).json({
      error: 'Username may only contain letters, numbers, dots, underscores, or hyphens.',
    });
    return;
  }

  setSetting(db, 'gym_name', gymName);
  setSetting(db, 'gym_tagline', gymTagline);

  if (includeStarterLibrary) {
    seedLibraryData(db);
  }

  const result = db
    .prepare(
      `INSERT INTO admins (full_name, username, email, password_hash, role, specialty, is_active)
       VALUES (?, ?, ?, ?, 'owner', 'Gym Owner & Head Coach', 1)`,
    )
    .run(fullName, username, email, hashPassword(password));

  const adminId = Number(result.lastInsertRowid);
  if (getSetting(db, 'seeded_kurdish_7', '') !== 'true') {
    seedKurdishSamplePlayers(db, adminId);
  }
  assignOrphanSeededRecords(db, adminId);
  createSessionForAdmin(res, adminId, req);

  const admin = db
    .prepare('SELECT id, full_name, username, email, role, specialty, avatar_filename, is_active FROM admins WHERE id = ?')
    .get(adminId);

  res.status(201).json({
    admin,
    gym: getPublicGymInfo(),
    intakeQuestions: getIntakeQuestions(db),
  });
});

router.post('/login', (req, res) => {
  const db = getDb();
  const username = cleanString(req.body?.username, 80).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  let adminRow = db
    .prepare('SELECT * FROM admins WHERE LOWER(username) = LOWER(?)')
    .get(username) as
    | {
        id: number;
        full_name: string;
        username: string;
        email: string;
        password_hash: string;
        role: 'owner' | 'admin';
        specialty: string;
        avatar_filename: string;
        is_active: number;
      }
    | undefined;

  if (!adminRow && username.includes('@')) {
    adminRow = db
      .prepare('SELECT * FROM admins WHERE email != \'\' AND LOWER(email) = LOWER(?) LIMIT 1')
      .get(username) as typeof adminRow;
  }

  if (!adminRow || !verifyPassword(password, adminRow.password_hash)) {
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  if (adminRow.is_active !== 1) {
    res.status(403).json({ error: 'This admin account is deactivated. Contact the Gym Owner.' });
    return;
  }

  createSessionForAdmin(res, adminRow.id, req);

  res.json({
    admin: {
      id: adminRow.id,
      full_name: adminRow.full_name,
      username: adminRow.username,
      email: adminRow.email,
      role: adminRow.role,
      specialty: adminRow.specialty,
      avatar_filename: adminRow.avatar_filename || '',
      is_active: adminRow.is_active,
    },
    gym: getPublicGymInfo(),
    intakeQuestions: getIntakeQuestions(db),
  });
});

router.post('/logout', (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  const db = getDb();
  res.json({
    admin: req.admin,
    gym: getPublicGymInfo(),
    intakeQuestions: getIntakeQuestions(db),
  });
});

router.post('/change-password', requireAuth, (req, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword || newPassword.length < 6) {
    res.status(400).json({ error: 'Current password and new password (min 6 characters) are required.' });
    return;
  }

  const db = getDb();
  const row = db.prepare('SELECT password_hash FROM admins WHERE id = ?').get(req.admin!.id) as
    | { password_hash: string }
    | undefined;

  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), req.admin!.id);
  res.json({ ok: true });
});

export default router;

