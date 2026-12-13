import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import { UPLOADS_DIR } from '../config';
import { generateNextPlayerCode, getDb, getIntakeQuestions } from '../db/database';
import type { IntakeQuestionDef } from '../db/defaultQuestions';
import { requireAuth } from '../middleware/auth';
import { avatarUpload, deleteEntityAvatar, removeAvatarFile, saveEntityAvatar, serveEntityAvatar } from '../utils/avatar';
import { cleanString, safeJsonParse, toNullableFloat, toNullableInt, toPositiveInt } from '../utils/validation';

const router = Router();
router.use(requireAuth);

const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024, // 12 MB per photo
    files: 12,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME[file.mimetype.toLowerCase()]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WEBP image files are allowed.'));
    }
  },
});

function validatePlayerId(rawId: unknown): number | null {
  return toPositiveInt(Array.isArray(rawId) ? rawId[0] : rawId);
}

// List players with search & filter
router.get('/', (req, res) => {
  const db = getDb();
  const q = cleanString(req.query.q, 120);
  const status = cleanString(req.query.status, 50);
  const goal = cleanString(req.query.goal, 60);
  const assignedAdminId = toPositiveInt(req.query.assignedAdminId);

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (q) {
    where.push(
      '(p.full_name LIKE ? OR p.player_code LIKE ? OR p.phone LIKE ? OR p.social_handle LIKE ? OR p.goal LIKE ?)',
    );
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }
  if (status && status !== 'All') {
    where.push('p.status = ?');
    params.push(status);
  }
  if (goal && goal !== 'All') {
    where.push('p.goal = ?');
    params.push(goal);
  }
  if (assignedAdminId) {
    where.push('p.assigned_admin_id = ?');
    params.push(assignedAdminId);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT
         p.*,
         a.full_name AS assigned_coach_name,
         (SELECT id FROM player_photos pp WHERE pp.player_id = p.id ORDER BY pp.taken_date DESC, pp.id DESC LIMIT 1) AS latest_photo_id,
         (SELECT COUNT(*) FROM player_answers pa WHERE pa.player_id = p.id AND TRIM(pa.answer) != '') AS answered_count,
         (SELECT COUNT(*) FROM player_answers pa WHERE pa.player_id = p.id AND pa.is_flagged = 1) AS flagged_answers_count,
         (SELECT COUNT(*) FROM player_photos pp WHERE pp.player_id = p.id) AS photos_count,
         (SELECT COUNT(*) FROM player_notes pn WHERE pn.player_id = p.id) AS notes_count,
         (SELECT id FROM player_courses pc WHERE pc.player_id = p.id AND pc.is_active = 1 ORDER BY pc.id DESC LIMIT 1) AS active_course_id,
         (SELECT title FROM player_courses pc WHERE pc.player_id = p.id AND pc.is_active = 1 ORDER BY pc.id DESC LIMIT 1) AS active_course_title,
         (SELECT id FROM player_food_plans pf WHERE pf.player_id = p.id AND pf.is_active = 1 ORDER BY pf.id DESC LIMIT 1) AS active_food_plan_id,
         (SELECT title FROM player_food_plans pf WHERE pf.player_id = p.id AND pf.is_active = 1 ORDER BY pf.id DESC LIMIT 1) AS active_food_plan_title
       FROM players p
       LEFT JOIN admins a ON a.id = p.assigned_admin_id
       ${whereClause}
       ORDER BY p.updated_at DESC, p.id DESC`,
    )
    .all(...params);

  res.json({ players: rows });
});

// Create new player
router.post('/', (req, res) => {
  const fullName = cleanString(req.body?.fullName, 120);
  if (!fullName) {
    res.status(400).json({ error: 'Player full name is required.' });
    return;
  }

  const db = getDb();
  const playerCode = cleanString(req.body?.playerCode, 30) || generateNextPlayerCode(db);
  const existingCode = db.prepare('SELECT id FROM players WHERE player_code = ?').get(playerCode);
  if (existingCode) {
    res.status(409).json({ error: `Player code "${playerCode}" already exists.` });
    return;
  }

  const gender = ['male', 'female', 'other'].includes(String(req.body?.gender))
    ? String(req.body.gender)
    : 'male';
  const age = toNullableInt(req.body?.age);
  const phone = cleanString(req.body?.phone, 50);
  const socialPlatform = cleanString(req.body?.socialPlatform, 40) || 'Instagram';
  const socialHandle = cleanString(req.body?.socialHandle, 120);
  const heightCm = toNullableFloat(req.body?.heightCm);
  const startWeightKg = toNullableFloat(req.body?.startWeightKg);
  const currentWeightKg = toNullableFloat(req.body?.currentWeightKg) ?? startWeightKg;
  const targetWeightKg = toNullableFloat(req.body?.targetWeightKg);
  const bodyFatPct = toNullableFloat(req.body?.bodyFatPct);
  const goal = cleanString(req.body?.goal, 60) || 'Muscle Gain';
  const activityLevel = cleanString(req.body?.activityLevel, 40) || 'Moderate';
  const trainingLocation = cleanString(req.body?.trainingLocation, 60) || 'Commercial Gym';
  const status = cleanString(req.body?.status, 40) || 'Intake Pending';
  const medicalAlert = cleanString(req.body?.medicalAlert, 500);
  const coachSummary = cleanString(req.body?.coachSummary, 2000);
  const assignedAdminId = toPositiveInt(req.body?.assignedAdminId) ?? req.admin!.id;
  const joinedAt = cleanString(req.body?.joinedAt, 20) || new Date().toISOString().slice(0, 10);

  const result = db
    .prepare(
      `INSERT INTO players (
        player_code, full_name, gender, age, phone, social_platform, social_handle,
        height_cm, start_weight_kg, current_weight_kg, target_weight_kg, body_fat_pct,
        goal, activity_level, training_location, status, medical_alert, coach_summary,
        assigned_admin_id, created_by_admin_id, joined_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      playerCode,
      fullName,
      gender,
      age,
      phone,
      socialPlatform,
      socialHandle,
      heightCm,
      startWeightKg ?? currentWeightKg,
      currentWeightKg,
      targetWeightKg,
      bodyFatPct,
      goal,
      activityLevel,
      trainingLocation,
      status,
      medicalAlert,
      coachSummary,
      assignedAdminId,
      req.admin!.id,
      joinedAt,
    );

  const playerId = Number(result.lastInsertRowid);

  // Record initial weight check-in automatically if starting weight provided
  if (currentWeightKg !== null) {
    db.prepare(
      `INSERT INTO player_checkins (player_id, checkin_date, weight_kg, body_fat_pct, notes, recorded_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(playerId, joinedAt, currentWeightKg, bodyFatPct, 'Initial registration weight.', req.admin!.id);
  }

  const created = db.prepare('SELECT * FROM players WHERE id = ?').get(playerId);
  res.status(201).json({ player: created });
});

function buildPlayerDetail(db: DatabaseSync, playerId: number, questionDefs: IntakeQuestionDef[]) {
  const player = db
    .prepare(
      `SELECT p.*,
              a.full_name AS assigned_coach_name,
              c.full_name AS created_by_name
       FROM players p
       LEFT JOIN admins a ON a.id = p.assigned_admin_id
       LEFT JOIN admins c ON c.id = p.created_by_admin_id
       WHERE p.id = ?`,
    )
    .get(playerId);

  if (!player) return null;

  const answerRows = db
    .prepare(
      `SELECT pa.*, a.full_name AS updated_by_name
       FROM player_answers pa
       LEFT JOIN admins a ON a.id = pa.updated_by_admin_id
       WHERE pa.player_id = ?`,
    )
    .all(playerId) as Array<{
    question_number: number;
    answer: string;
    is_flagged: number;
    updated_at: string;
    updated_by_name: string | null;
  }>;

  const answerMap = new Map(answerRows.map((r) => [r.question_number, r]));
  const answers = questionDefs.map((q) => {
    const saved = answerMap.get(q.number);
    return {
      question_number: q.number,
      category: q.category,
      label: q.label,
      hint: q.hint,
      answer: saved?.answer ?? '',
      is_flagged: saved?.is_flagged ?? 0,
      updated_at: saved?.updated_at ?? null,
      updated_by_name: saved?.updated_by_name ?? null,
    };
  });

  const photos = db
    .prepare(
      `SELECT pp.*, a.full_name AS uploaded_by_name
       FROM player_photos pp
       LEFT JOIN admins a ON a.id = pp.uploaded_by_admin_id
       WHERE pp.player_id = ?
       ORDER BY pp.taken_date DESC, pp.id DESC`,
    )
    .all(playerId);

  const checkins = db
    .prepare(
      `SELECT pc.*, a.full_name AS recorded_by_name
       FROM player_checkins pc
       LEFT JOIN admins a ON a.id = pc.recorded_by_admin_id
       WHERE pc.player_id = ?
       ORDER BY pc.checkin_date ASC, pc.id ASC`,
    )
    .all(playerId);

  const notes = db
    .prepare(
      `SELECT pn.*, a.full_name AS author_name
       FROM player_notes pn
       LEFT JOIN admins a ON a.id = pn.author_admin_id
       WHERE pn.player_id = ?
       ORDER BY pn.is_pinned DESC, pn.created_at DESC, pn.id DESC`,
    )
    .all(playerId);

  const rawCourses = db
    .prepare(
      `SELECT pc.*, a.full_name AS created_by_name
       FROM player_courses pc
       LEFT JOIN admins a ON a.id = pc.created_by_admin_id
       WHERE pc.player_id = ?
       ORDER BY pc.is_active DESC, pc.created_at DESC, pc.id DESC`,
    )
    .all(playerId) as Array<Record<string, unknown>>;

  const courses = rawCourses.map((c) => ({
    ...c,
    days: safeJsonParse(c.days_json as string, []),
  }));

  const rawFoodPlans = db
    .prepare(
      `SELECT pf.*, a.full_name AS created_by_name
       FROM player_food_plans pf
       LEFT JOIN admins a ON a.id = pf.created_by_admin_id
       WHERE pf.player_id = ?
       ORDER BY pf.is_active DESC, pf.created_at DESC, pf.id DESC`,
    )
    .all(playerId) as Array<Record<string, unknown>>;

  const foodPlans = rawFoodPlans.map((fp) => ({
    ...fp,
    meals: safeJsonParse(fp.meals_json as string, []),
  }));

  return {
    player,
    answers,
    photos,
    checkins,
    notes,
    courses,
    foodPlans,
  };
}

// Bulk export full player details for PDF generation
router.post('/export', (req, res) => {
  const db = getDb();
  const questionDefs = getIntakeQuestions(db);
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : null;

  let targetIds: number[] = [];
  if (rawIds && rawIds.length > 0) {
    targetIds = rawIds.map((v: unknown) => toPositiveInt(v)).filter((v: number | null): v is number => v !== null);
  } else {
    const rows = db.prepare('SELECT id FROM players ORDER BY player_code ASC, id ASC').all() as Array<{ id: number }>;
    targetIds = rows.map((r) => r.id);
  }

  const details = targetIds
    .map((pid) => buildPlayerDetail(db, pid, questionDefs))
    .filter((d): d is NonNullable<typeof d> => d !== null);

  res.json({ players: details });
});

// Get full single player record with 25 questions, photos, check-ins, notes, courses, food plans
router.get('/:id', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const db = getDb();
  const detail = buildPlayerDetail(db, playerId, getIntakeQuestions(db));
  if (!detail) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  res.json(detail);
});

// Update player details
router.put('/:id', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM players WHERE id = ?').get(playerId);
  if (!existing) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const fullName = cleanString(req.body?.fullName, 120);
  if (!fullName) {
    res.status(400).json({ error: 'Player full name is required.' });
    return;
  }

  const gender = ['male', 'female', 'other'].includes(String(req.body?.gender))
    ? String(req.body.gender)
    : 'male';

  db.prepare(
    `UPDATE players SET
      full_name = ?,
      gender = ?,
      age = ?,
      phone = ?,
      social_platform = ?,
      social_handle = ?,
      height_cm = ?,
      start_weight_kg = ?,
      current_weight_kg = ?,
      target_weight_kg = ?,
      body_fat_pct = ?,
      goal = ?,
      activity_level = ?,
      training_location = ?,
      status = ?,
      medical_alert = ?,
      coach_summary = ?,
      assigned_admin_id = ?,
      joined_at = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    fullName,
    gender,
    toNullableInt(req.body?.age),
    cleanString(req.body?.phone, 50),
    cleanString(req.body?.socialPlatform, 40) || 'Instagram',
    cleanString(req.body?.socialHandle, 120),
    toNullableFloat(req.body?.heightCm),
    toNullableFloat(req.body?.startWeightKg),
    toNullableFloat(req.body?.currentWeightKg),
    toNullableFloat(req.body?.targetWeightKg),
    toNullableFloat(req.body?.bodyFatPct),
    cleanString(req.body?.goal, 60) || 'Muscle Gain',
    cleanString(req.body?.activityLevel, 40) || 'Moderate',
    cleanString(req.body?.trainingLocation, 60) || 'Commercial Gym',
    cleanString(req.body?.status, 40) || 'Active',
    cleanString(req.body?.medicalAlert, 500),
    cleanString(req.body?.coachSummary, 2000),
    toPositiveInt(req.body?.assignedAdminId),
    cleanString(req.body?.joinedAt, 20) || new Date().toISOString().slice(0, 10),
    playerId,
  );

  const updated = db
    .prepare(
      `SELECT p.*, a.full_name AS assigned_coach_name
       FROM players p
       LEFT JOIN admins a ON a.id = p.assigned_admin_id
       WHERE p.id = ?`,
    )
    .get(playerId);

  res.json({ player: updated });
});

// Delete player & remove uploaded files
router.delete('/:id', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const db = getDb();
  const target = db.prepare('SELECT avatar_filename FROM players WHERE id = ?').get(playerId) as
    | { avatar_filename: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  db.prepare('DELETE FROM players WHERE id = ?').run(playerId);
  removeAvatarFile(target.avatar_filename);

  const playerDir = path.join(UPLOADS_DIR, 'players', String(playerId));
  if (fs.existsSync(playerDir)) {
    fs.rmSync(playerDir, { recursive: true, force: true });
  }

  res.json({ ok: true });
});

// Profile picture (avatar) endpoints for a player
router.get('/:id/avatar', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }
  serveEntityAvatar(req, res, getDb(), 'players', playerId);
});

router.post('/:id/avatar', avatarUpload.single('avatar'), (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: 'Please select an image file (JPG, PNG, or WEBP).' });
    return;
  }
  const avatarFilename = saveEntityAvatar(getDb(), 'players', playerId, req.file);
  if (!avatarFilename) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  res.json({ ok: true, avatar_filename: avatarFilename });
});

router.delete('/:id/avatar', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }
  const deleted = deleteEntityAvatar(getDb(), 'players', playerId);
  if (!deleted) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  res.json({ ok: true });
});

// Save answers to any/all of the 25 intake questions
router.put('/:id/answers', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM players WHERE id = ?').get(playerId);
  if (!exists) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const items = Array.isArray(req.body?.answers) ? req.body.answers : [];
  const upsert = db.prepare(
    `INSERT INTO player_answers (player_id, question_number, answer, is_flagged, updated_by_admin_id, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(player_id, question_number) DO UPDATE SET
       answer = excluded.answer,
       is_flagged = excluded.is_flagged,
       updated_by_admin_id = excluded.updated_by_admin_id,
       updated_at = datetime('now')`,
  );

  db.exec('BEGIN');
  try {
    for (const item of items) {
      const qNum = Number(item?.question_number);
      if (!Number.isInteger(qNum) || qNum < 1 || qNum > 25) continue;
      const answer = cleanString(item?.answer, 4000);
      const isFlagged = item?.is_flagged ? 1 : 0;
      upsert.run(playerId, qNum, answer, isFlagged, req.admin!.id);
    }
    db.prepare("UPDATE players SET updated_at = datetime('now') WHERE id = ?").run(playerId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const answeredCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM player_answers WHERE player_id = ? AND TRIM(answer) != ''")
      .get(playerId) as { cnt: number }
  ).cnt;

  res.json({ ok: true, answeredCount });
});

// Upload body photos (multipart/form-data: photos[])
router.post('/:id/photos', upload.array('photos', 12), (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM players WHERE id = ?').get(playerId);
  if (!exists) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const files = req.files as Express.Multer.File[] | undefined;
  if (!files || files.length === 0) {
    res.status(400).json({ error: 'Please choose at least one image file (JPG, PNG, or WEBP).' });
    return;
  }

  const pose = cleanString(req.body?.pose, 40) || 'Front';
  const takenDate = cleanString(req.body?.takenDate, 20) || new Date().toISOString().slice(0, 10);
  const weightKg = toNullableFloat(req.body?.weightKg);
  const notes = cleanString(req.body?.notes, 500);

  const playerDir = path.join(UPLOADS_DIR, 'players', String(playerId));
  fs.mkdirSync(playerDir, { recursive: true });

  const insertPhoto = db.prepare(
    `INSERT INTO player_photos (player_id, filename, original_name, mime_type, size_bytes, pose, taken_date, weight_kg, notes, uploaded_by_admin_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const insertedIds: number[] = [];
  const writtenPaths: string[] = [];
  db.exec('BEGIN');
  try {
    for (const file of files) {
      const ext = ALLOWED_IMAGE_MIME[file.mimetype.toLowerCase()] || '.jpg';
      const safeName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
      const fullPath = path.join(playerDir, safeName);
      fs.writeFileSync(fullPath, file.buffer);
      writtenPaths.push(fullPath);
      const relPath = `players/${playerId}/${safeName}`;
      const result = insertPhoto.run(
        playerId,
        relPath,
        cleanString(file.originalname, 200) || safeName,
        file.mimetype.toLowerCase(),
        file.size,
        pose,
        takenDate,
        weightKg,
        notes,
        req.admin!.id,
      );
      insertedIds.push(Number(result.lastInsertRowid));
    }
    db.prepare("UPDATE players SET updated_at = datetime('now') WHERE id = ?").run(playerId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    for (const p of writtenPaths) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    throw err;
  }

  const photos = db
    .prepare(
      `SELECT pp.*, a.full_name AS uploaded_by_name
       FROM player_photos pp
       LEFT JOIN admins a ON a.id = pp.uploaded_by_admin_id
       WHERE pp.id IN (${insertedIds.map(() => '?').join(',')})`,
    )
    .all(...insertedIds);

  res.status(201).json({ photos });
});

// Update photo metadata
router.put('/:id/photos/:photoId', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  const photoId = validatePlayerId(req.params.photoId);
  if (!playerId || !photoId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }

  const db = getDb();
  const result = db
    .prepare('UPDATE player_photos SET pose = ?, taken_date = ?, weight_kg = ?, notes = ? WHERE id = ? AND player_id = ?')
    .run(
      cleanString(req.body?.pose, 40) || 'Front',
      cleanString(req.body?.takenDate, 20) || new Date().toISOString().slice(0, 10),
      toNullableFloat(req.body?.weightKg),
      cleanString(req.body?.notes, 500),
      photoId,
      playerId,
    );

  if (result.changes === 0) {
    res.status(404).json({ error: 'Photo not found.' });
    return;
  }

  const updated = db
    .prepare(
      `SELECT pp.*, a.full_name AS uploaded_by_name
       FROM player_photos pp
       LEFT JOIN admins a ON a.id = pp.uploaded_by_admin_id
       WHERE pp.id = ?`,
    )
    .get(photoId);

  res.json({ photo: updated });
});

// Serve uploaded body photo safely (authenticated admins only)
router.get('/:id/photos/:photoId/file', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  const photoId = validatePlayerId(req.params.photoId);
  if (!playerId || !photoId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }

  const db = getDb();
  const photo = db
    .prepare('SELECT filename, mime_type, size_bytes FROM player_photos WHERE id = ? AND player_id = ?')
    .get(photoId, playerId) as { filename: string; mime_type: string; size_bytes: number } | undefined;

  if (!photo) {
    res.status(404).json({ error: 'Photo not found.' });
    return;
  }

  const uploadsRoot = path.resolve(UPLOADS_DIR);
  const targetPath = path.resolve(UPLOADS_DIR, photo.filename);
  if (!targetPath.startsWith(uploadsRoot + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).json({ error: 'Photo file missing on disk.' });
    return;
  }

  const etag = `W/"photo-${photoId}-${photo.size_bytes}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Content-Type', photo.mime_type || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=604800');
  if (photo.mime_type === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  }
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }
  res.sendFile(targetPath, { dotfiles: 'allow' });
});

// Delete photo
router.delete('/:id/photos/:photoId', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  const photoId = validatePlayerId(req.params.photoId);
  if (!playerId || !photoId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }

  const db = getDb();
  const photo = db
    .prepare('SELECT filename FROM player_photos WHERE id = ? AND player_id = ?')
    .get(photoId, playerId) as { filename: string } | undefined;
  if (!photo) {
    res.status(404).json({ error: 'Photo not found.' });
    return;
  }

  db.prepare('DELETE FROM player_photos WHERE id = ? AND player_id = ?').run(photoId, playerId);
  db.prepare("UPDATE players SET updated_at = datetime('now') WHERE id = ?").run(playerId);

  const uploadsRoot = path.resolve(UPLOADS_DIR);
  const targetPath = path.resolve(UPLOADS_DIR, photo.filename);
  if (targetPath.startsWith(uploadsRoot + path.sep) && fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }

  res.json({ ok: true });
});

// Add weight / measurement check-in
router.post('/:id/checkins', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM players WHERE id = ?').get(playerId);
  if (!exists) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const checkinDate = cleanString(req.body?.checkinDate, 20) || new Date().toISOString().slice(0, 10);
  const weightKg = toNullableFloat(req.body?.weightKg);
  const bodyFatPct = toNullableFloat(req.body?.bodyFatPct);
  const chestCm = toNullableFloat(req.body?.chestCm);
  const waistCm = toNullableFloat(req.body?.waistCm);
  const hipsCm = toNullableFloat(req.body?.hipsCm);
  const armsCm = toNullableFloat(req.body?.armsCm);
  const thighsCm = toNullableFloat(req.body?.thighsCm);
  const adherenceScore = toNullableInt(req.body?.adherenceScore);
  const notes = cleanString(req.body?.notes, 1000);

  const result = db
    .prepare(
      `INSERT INTO player_checkins (
        player_id, checkin_date, weight_kg, body_fat_pct, chest_cm, waist_cm, hips_cm, arms_cm, thighs_cm, adherence_score, notes, recorded_by_admin_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      playerId,
      checkinDate,
      weightKg,
      bodyFatPct,
      chestCm,
      waistCm,
      hipsCm,
      armsCm,
      thighsCm,
      adherenceScore,
      notes,
      req.admin!.id,
    );

  // Sync player's latest current weight & body fat from most recent check-in
  const latestWeightRow = db
    .prepare(
      'SELECT weight_kg, body_fat_pct FROM player_checkins WHERE player_id = ? AND weight_kg IS NOT NULL ORDER BY checkin_date DESC, id DESC LIMIT 1',
    )
    .get(playerId) as { weight_kg: number | null; body_fat_pct: number | null } | undefined;
  if (latestWeightRow?.weight_kg !== undefined && latestWeightRow.weight_kg !== null) {
    db.prepare(
      "UPDATE players SET current_weight_kg = ?, body_fat_pct = COALESCE(?, body_fat_pct), updated_at = datetime('now') WHERE id = ?",
    ).run(latestWeightRow.weight_kg, latestWeightRow.body_fat_pct, playerId);
  }

  const created = db
    .prepare(
      `SELECT pc.*, a.full_name AS recorded_by_name
       FROM player_checkins pc
       LEFT JOIN admins a ON a.id = pc.recorded_by_admin_id
       WHERE pc.id = ?`,
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ checkin: created });
});

router.delete('/:id/checkins/:checkinId', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  const checkinId = validatePlayerId(req.params.checkinId);
  if (!playerId || !checkinId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }

  const db = getDb();
  const result = db.prepare('DELETE FROM player_checkins WHERE id = ? AND player_id = ?').run(checkinId, playerId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Check-in not found.' });
    return;
  }

  // Keep player's current weight & body fat in sync with remaining check-ins
  const latestWeightRow = db
    .prepare(
      'SELECT weight_kg, body_fat_pct FROM player_checkins WHERE player_id = ? AND weight_kg IS NOT NULL ORDER BY checkin_date DESC, id DESC LIMIT 1',
    )
    .get(playerId) as { weight_kg: number | null; body_fat_pct: number | null } | undefined;
  if (latestWeightRow?.weight_kg !== undefined && latestWeightRow.weight_kg !== null) {
    db.prepare(
      "UPDATE players SET current_weight_kg = ?, body_fat_pct = COALESCE(?, body_fat_pct), updated_at = datetime('now') WHERE id = ?",
    ).run(latestWeightRow.weight_kg, latestWeightRow.body_fat_pct, playerId);
  } else {
    db.prepare(
      "UPDATE players SET current_weight_kg = start_weight_kg, updated_at = datetime('now') WHERE id = ?",
    ).run(playerId);
  }
  res.json({ ok: true });
});

// Notes CRUD
router.post('/:id/notes', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const content = cleanString(req.body?.content, 5000);
  if (!content) {
    res.status(400).json({ error: 'Note content is required.' });
    return;
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM players WHERE id = ?').get(playerId);
  if (!exists) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const category = cleanString(req.body?.category, 50) || 'General';
  const title = cleanString(req.body?.title, 140);
  const isPinned = req.body?.isPinned ? 1 : 0;

  const result = db
    .prepare(
      `INSERT INTO player_notes (player_id, category, title, content, is_pinned, author_admin_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(playerId, category, title, content, isPinned, req.admin!.id);

  db.prepare("UPDATE players SET updated_at = datetime('now') WHERE id = ?").run(playerId);

  const created = db
    .prepare(
      `SELECT pn.*, a.full_name AS author_name
       FROM player_notes pn
       LEFT JOIN admins a ON a.id = pn.author_admin_id
       WHERE pn.id = ?`,
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ note: created });
});

router.put('/:id/notes/:noteId', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  const noteId = validatePlayerId(req.params.noteId);
  if (!playerId || !noteId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM player_notes WHERE id = ? AND player_id = ?')
    .get(noteId, playerId) as { category: string; title: string; content: string; is_pinned: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }

  const category = req.body?.category !== undefined ? cleanString(req.body.category, 50) : existing.category;
  const title = req.body?.title !== undefined ? cleanString(req.body.title, 140) : existing.title;
  const content = req.body?.content !== undefined ? cleanString(req.body.content, 5000) : existing.content;
  const isPinned = req.body?.isPinned !== undefined ? (req.body.isPinned ? 1 : 0) : existing.is_pinned;

  if (!content) {
    res.status(400).json({ error: 'Note content cannot be empty.' });
    return;
  }

  db.prepare(
    "UPDATE player_notes SET category = ?, title = ?, content = ?, is_pinned = ?, updated_at = datetime('now') WHERE id = ? AND player_id = ?",
  ).run(category, title, content, isPinned, noteId, playerId);

  const updated = db
    .prepare(
      `SELECT pn.*, a.full_name AS author_name
       FROM player_notes pn
       LEFT JOIN admins a ON a.id = pn.author_admin_id
       WHERE pn.id = ?`,
    )
    .get(noteId);

  res.json({ note: updated });
});

router.delete('/:id/notes/:noteId', (req, res) => {
  const playerId = validatePlayerId(req.params.id);
  const noteId = validatePlayerId(req.params.noteId);
  if (!playerId || !noteId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }

  const db = getDb();
  const result = db.prepare('DELETE FROM player_notes WHERE id = ? AND player_id = ?').run(noteId, playerId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  db.prepare("UPDATE players SET updated_at = datetime('now') WHERE id = ?").run(playerId);
  res.json({ ok: true });
});

export default router;
