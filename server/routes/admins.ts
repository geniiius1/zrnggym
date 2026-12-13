import { Router } from 'express';
import { getDb } from '../db/database';
import { hashPassword, requireAuth, requireOwner } from '../middleware/auth';
import { avatarUpload, deleteEntityAvatar, removeAvatarFile, saveEntityAvatar, serveEntityAvatar } from '../utils/avatar';
import { cleanString, toPositiveInt } from '../utils/validation';

const router = Router();

router.use(requireAuth);

// List all admins (visible to logged-in staff for assignment dropdowns & team directory)
router.get('/', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         a.id, a.full_name, a.username, a.email, a.role, a.specialty, a.avatar_filename, a.is_active, a.last_login_at, a.created_at,
         (SELECT COUNT(*) FROM players p WHERE p.assigned_admin_id = a.id) AS assigned_players_count
       FROM admins a
       ORDER BY CASE WHEN a.role = 'owner' THEN 0 ELSE 1 END, a.created_at ASC`,
    )
    .all();
  res.json({ admins: rows });
});

// Owner creates a new admin / coach account
router.post('/', requireOwner, (req, res) => {
  const fullName = cleanString(req.body?.fullName, 100);
  const username = cleanString(req.body?.username, 60).toLowerCase();
  const email = cleanString(req.body?.email, 120);
  const specialty = cleanString(req.body?.specialty, 120);
  const role = req.body?.role === 'owner' ? 'owner' : 'admin';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!fullName || !username || password.length < 6) {
    res.status(400).json({
      error: 'Full name, username, and password (at least 6 characters) are required.',
    });
    return;
  }

  if (!/^[a-z0-9._-]+$/.test(username)) {
    res.status(400).json({
      error: 'Username may only contain letters, numbers, dots, underscores, or hyphens.',
    });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM admins WHERE LOWER(username) = LOWER(?)').get(username);
  if (existing) {
    res.status(409).json({ error: `Username "${username}" is already taken.` });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO admins (full_name, username, email, password_hash, role, specialty, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
    )
    .run(fullName, username, email, hashPassword(password), role, specialty);

  const created = db
    .prepare(
      `SELECT id, full_name, username, email, role, specialty, avatar_filename, is_active, last_login_at, created_at,
              0 AS assigned_players_count
       FROM admins WHERE id = ?`,
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ admin: created });
});

// Owner updates admin profile, role, active state, or resets password
router.put('/:id', requireOwner, (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid admin ID.' });
    return;
  }

  const db = getDb();
  const target = db.prepare('SELECT * FROM admins WHERE id = ?').get(id) as
    | { id: number; role: string; is_active: number }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'Admin not found.' });
    return;
  }

  const fullName = cleanString(req.body?.fullName, 100);
  const email = cleanString(req.body?.email, 120);
  const specialty = cleanString(req.body?.specialty, 120);
  const nextRole = req.body?.role === 'owner' ? 'owner' : 'admin';
  const nextActive = req.body?.isActive === false || req.body?.isActive === 0 ? 0 : 1;
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!fullName) {
    res.status(400).json({ error: 'Full name is required.' });
    return;
  }

  if (id === req.admin!.id && nextActive === 0) {
    res.status(400).json({ error: 'You cannot deactivate your own active account.' });
    return;
  }

  // Ensure at least one active owner always remains
  if (target.role === 'owner' && (nextRole !== 'owner' || nextActive === 0)) {
    const otherActiveOwners = (
      db
        .prepare("SELECT COUNT(*) AS cnt FROM admins WHERE role = 'owner' AND is_active = 1 AND id != ?")
        .get(id) as { cnt: number }
    ).cnt;
    if (otherActiveOwners === 0) {
      res.status(400).json({ error: 'At least one active Gym Owner account must remain.' });
      return;
    }
  }

  db.prepare(
    'UPDATE admins SET full_name = ?, email = ?, specialty = ?, role = ?, is_active = ? WHERE id = ?',
  ).run(fullName, email, specialty, nextRole, nextActive, id);

  if (newPassword) {
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), id);
  }

  if (nextActive === 0) {
    db.prepare('DELETE FROM sessions WHERE admin_id = ?').run(id);
  }

  const updated = db
    .prepare(
      `SELECT id, full_name, username, email, role, specialty, avatar_filename, is_active, last_login_at, created_at,
              (SELECT COUNT(*) FROM players p WHERE p.assigned_admin_id = admins.id) AS assigned_players_count
       FROM admins WHERE id = ?`,
    )
    .get(id);

  res.json({ admin: updated });
});

router.delete('/:id', requireOwner, (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid admin ID.' });
    return;
  }
  if (id === req.admin!.id) {
    res.status(400).json({ error: 'You cannot delete your own currently logged-in account.' });
    return;
  }

  const db = getDb();
  const target = db.prepare('SELECT role, avatar_filename FROM admins WHERE id = ?').get(id) as
    | { role: string; avatar_filename: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'Admin not found.' });
    return;
  }

  if (target.role === 'owner') {
    const otherOwners = (
      db.prepare("SELECT COUNT(*) AS cnt FROM admins WHERE role = 'owner' AND is_active = 1 AND id != ?").get(id) as {
        cnt: number;
      }
    ).cnt;
    if (otherOwners === 0) {
      res.status(400).json({ error: 'Cannot delete the last active Gym Owner.' });
      return;
    }
  }

  db.prepare('DELETE FROM admins WHERE id = ?').run(id);
  removeAvatarFile(target.avatar_filename);
  res.json({ ok: true });
});

router.get('/:id/avatar', (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid admin ID.' });
    return;
  }
  serveEntityAvatar(req, res, getDb(), 'admins', id);
});

router.post('/:id/avatar', avatarUpload.single('avatar'), (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid admin ID.' });
    return;
  }
  if (req.admin!.role !== 'owner' && req.admin!.id !== id) {
    res.status(403).json({ error: 'You can only change your own profile picture.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: 'Please select an image file (JPG, PNG, or WEBP).' });
    return;
  }

  const avatarFilename = saveEntityAvatar(getDb(), 'admins', id, req.file);
  if (!avatarFilename) {
    res.status(404).json({ error: 'Admin not found.' });
    return;
  }
  res.json({ ok: true, avatar_filename: avatarFilename });
});

router.delete('/:id/avatar', (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid admin ID.' });
    return;
  }
  if (req.admin!.role !== 'owner' && req.admin!.id !== id) {
    res.status(403).json({ error: 'You can only remove your own profile picture.' });
    return;
  }
  const removed = deleteEntityAvatar(getDb(), 'admins', id);
  if (!removed) {
    res.status(404).json({ error: 'Admin not found.' });
    return;
  }
  res.json({ ok: true });
});

export default router;

