import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { DATA_DIR, DB_PATH, DEMO_MODE, UPLOADS_DIR } from '../config';
import { getDb, getIntakeQuestions, getSetting, resetDbConnection, setSetting } from '../db/database';
import { DEFAULT_INTAKE_QUESTIONS, type IntakeQuestionDef } from '../db/defaultQuestions';
import { seedDemoData } from '../db/seed';
import { requireAuth, requireOwner, resolveSessionAdmin } from '../middleware/auth';
import { cleanString } from '../utils/validation';

const dbUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
});

const router = Router();
router.use(requireAuth);

router.get('/', (_req, res) => {
  const db = getDb();
  res.json({
    gym: {
      gymName: getSetting(db, 'gym_name', 'ZRNG GYM'),
      gymTagline: getSetting(db, 'gym_tagline', 'Performance Coaching & Nutrition Lab'),
      gymPhone: getSetting(db, 'gym_phone', ''),
      gymSocial: getSetting(db, 'gym_social', '@zrnggym'),
      gymAddress: getSetting(db, 'gym_address', ''),
    },
    intakeQuestions: getIntakeQuestions(db),
    demoMode: DEMO_MODE,
    dataDir: DATA_DIR,
  });
});

router.put('/branding', requireOwner, (req, res) => {
  const db = getDb();
  const gymName = cleanString(req.body?.gymName, 100) || 'ZRNG GYM';
  const gymTagline = cleanString(req.body?.gymTagline, 160);
  const gymPhone = cleanString(req.body?.gymPhone, 60);
  const gymSocial = cleanString(req.body?.gymSocial, 120);
  const gymAddress = cleanString(req.body?.gymAddress, 240);

  setSetting(db, 'gym_name', gymName);
  setSetting(db, 'gym_tagline', gymTagline);
  setSetting(db, 'gym_phone', gymPhone);
  setSetting(db, 'gym_social', gymSocial);
  setSetting(db, 'gym_address', gymAddress);

  res.json({
    gym: { gymName, gymTagline, gymPhone, gymSocial, gymAddress },
  });
});

router.put('/questions', requireOwner, (req, res) => {
  const incoming = Array.isArray(req.body?.questions) ? req.body.questions : null;
  if (!incoming || incoming.length !== 25) {
    res.status(400).json({ error: 'Exactly 25 intake questions are required.' });
    return;
  }

  const normalized: IntakeQuestionDef[] = incoming.map((item: Partial<IntakeQuestionDef>, idx: number) => {
    const def = DEFAULT_INTAKE_QUESTIONS[idx];
    return {
      number: idx + 1,
      category: cleanString(item?.category, 60) || def.category,
      label: cleanString(item?.label, 300) || def.label,
      hint: cleanString(item?.hint, 300),
    };
  });

  const db = getDb();
  setSetting(db, 'intake_questions', JSON.stringify(normalized));
  res.json({ intakeQuestions: normalized });
});

router.post('/questions/reset', requireOwner, (_req, res) => {
  const db = getDb();
  setSetting(db, 'intake_questions', JSON.stringify(DEFAULT_INTAKE_QUESTIONS));
  res.json({ intakeQuestions: DEFAULT_INTAKE_QUESTIONS });
});

// Download raw SQLite DB snapshot
router.get('/backup/db', requireOwner, (_req, res) => {
  const db = getDb();
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  const timestamp = new Date().toISOString().slice(0, 10);
  res.download(DB_PATH, `zrnggym-backup-${timestamp}.db`, { dotfiles: 'allow' });
});

// Restore a raw SQLite .db snapshot safely (Owner only)
router.post('/backup/import-db', requireOwner, dbUpload.single('dbFile'), (req, res) => {
  const file = req.file;
  if (!file || file.buffer.length < 100) {
    res.status(400).json({ error: 'Please upload a valid .db SQLite file.' });
    return;
  }

  const header = file.buffer.subarray(0, 16).toString('utf8');
  if (header !== 'SQLite format 3\0') {
    res.status(400).json({ error: 'Invalid file format. Expected a SQLite 3 database (.db) file.' });
    return;
  }

  const rollbackBuf = fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : null;
  resetDbConnection();

  try {
    for (const suffix of ['-wal', '-shm']) {
      const sideFile = `${DB_PATH}${suffix}`;
      if (fs.existsSync(sideFile)) fs.rmSync(sideFile, { force: true });
    }
    fs.writeFileSync(DB_PATH, file.buffer);
    const db = getDb();
    const playerCount = (db.prepare('SELECT COUNT(*) AS cnt FROM players').get() as { cnt: number }).cnt;
    const currentSession = resolveSessionAdmin(req);
    res.json({ ok: true, totalPlayers: playerCount, requiresRelogin: !currentSession });
  } catch (err) {
    resetDbConnection();
    if (rollbackBuf) {
      fs.writeFileSync(DB_PATH, rollbackBuf);
    }
    getDb();
    res.status(400).json({ error: (err as Error).message || 'Could not restore SQLite database.' });
  }
});

// Export full portable JSON archive (all records + base64 body photos)
router.get('/backup/export', requireOwner, (_req, res) => {
  const db = getDb();
  const photosRaw = db.prepare('SELECT * FROM player_photos').all() as Array<{
    id: number;
    player_id: number;
    filename: string;
    original_name: string;
    mime_type: string;
    size_bytes: number;
    pose: string;
    taken_date: string;
    weight_kg: number | null;
    notes: string;
    uploaded_by_admin_id: number | null;
    created_at: string;
  }>;

  const uploadsRoot = path.resolve(UPLOADS_DIR);
  const photos = photosRaw.map((p) => {
    let base64Data = '';
    const filePath = path.resolve(UPLOADS_DIR, p.filename);
    if (filePath.startsWith(uploadsRoot + path.sep) && fs.existsSync(filePath)) {
      base64Data = fs.readFileSync(filePath).toString('base64');
    }
    return { ...p, base64Data };
  });

  const playersRaw = db.prepare('SELECT * FROM players').all() as Array<Record<string, unknown>>;
  const playersExport = playersRaw.map((pl) => {
    let avatar_base64 = '';
    const rel = typeof pl.avatar_filename === 'string' ? pl.avatar_filename : '';
    if (rel) {
      const avPath = path.resolve(UPLOADS_DIR, rel);
      if (avPath.startsWith(uploadsRoot + path.sep) && fs.existsSync(avPath)) {
        avatar_base64 = fs.readFileSync(avPath).toString('base64');
      }
    }
    return { ...pl, avatar_base64 };
  });

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: db.prepare('SELECT * FROM settings').all(),
    exercises: db.prepare('SELECT * FROM exercises').all(),
    course_templates: db.prepare('SELECT * FROM course_templates').all(),
    foods: db.prepare('SELECT * FROM foods').all(),
    food_plan_templates: db.prepare('SELECT * FROM food_plan_templates').all(),
    players: playersExport,
    player_answers: db.prepare('SELECT * FROM player_answers').all(),
    player_checkins: db.prepare('SELECT * FROM player_checkins').all(),
    player_notes: db.prepare('SELECT * FROM player_notes').all(),
    player_courses: db.prepare('SELECT * FROM player_courses').all(),
    player_food_plans: db.prepare('SELECT * FROM player_food_plans').all(),
    player_photos: photos,
  };

  const dateTag = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="zrnggym-portable-backup-${dateTag}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

// Import portable JSON archive (restores players, plans, templates, and body photos; keeps current admins intact)
router.post('/backup/import', requireOwner, (req, res) => {
  const data = req.body;
  if (!data || typeof data !== 'object' || !Array.isArray(data.players)) {
    res.status(400).json({ error: 'Invalid backup file format.' });
    return;
  }

  const db = getDb();
  const mode = data.mode === 'merge' ? 'merge' : 'replace';

  db.exec('BEGIN');
  try {
    if (mode === 'replace') {
      db.exec(`
        DELETE FROM player_photos;
        DELETE FROM player_answers;
        DELETE FROM player_checkins;
        DELETE FROM player_notes;
        DELETE FROM player_courses;
        DELETE FROM player_food_plans;
        DELETE FROM players;
        DELETE FROM course_templates;
        DELETE FROM food_plan_templates;
        DELETE FROM exercises;
        DELETE FROM foods;
      `);
      const playersUploadDir = path.join(UPLOADS_DIR, 'players');
      if (fs.existsSync(playersUploadDir)) {
        fs.rmSync(playersUploadDir, { recursive: true, force: true });
      }
      fs.mkdirSync(playersUploadDir, { recursive: true });
      const avatarsUploadDir = path.join(UPLOADS_DIR, 'avatars');
      fs.mkdirSync(avatarsUploadDir, { recursive: true });
      for (const f of fs.readdirSync(avatarsUploadDir)) {
        if (f.startsWith('players-')) {
          fs.rmSync(path.join(avatarsUploadDir, f), { force: true });
        }
      }
    }

    if (Array.isArray(data.settings)) {
      const upsertSet = db.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      );
      for (const s of data.settings) {
        if (s?.key && typeof s.value === 'string') {
          upsertSet.run(s.key, s.value);
        }
      }
    }

    if (Array.isArray(data.exercises)) {
      const insEx = db.prepare(
        'INSERT INTO exercises (name, muscle_group, equipment, default_sets, default_reps, default_rest, cues) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      for (const e of data.exercises) {
        insEx.run(
          e.name || 'Exercise',
          e.muscle_group || 'Full Body',
          e.equipment || 'Gym',
          e.default_sets || '3',
          e.default_reps || '10-12',
          e.default_rest || '90s',
          e.cues || '',
        );
      }
    }

    if (Array.isArray(data.foods)) {
      const insFood = db.prepare(
        'INSERT INTO foods (name, category, serving_label, calories, protein_g, carbs_g, fats_g, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      );
      for (const f of data.foods) {
        insFood.run(
          f.name || 'Food',
          f.category || 'Protein',
          f.serving_label || '100g',
          Number(f.calories) || 0,
          Number(f.protein_g) || 0,
          Number(f.carbs_g) || 0,
          Number(f.fats_g) || 0,
          f.notes || '',
        );
      }
    }

    if (Array.isArray(data.course_templates)) {
      const insCt = db.prepare(
        'INSERT INTO course_templates (title, goal, level, days_per_week, description, cardio_notes, days_json, created_by_admin_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      );
      for (const ct of data.course_templates) {
        insCt.run(
          ct.title || 'Template',
          ct.goal || 'Hypertrophy',
          ct.level || 'Intermediate',
          Number(ct.days_per_week) || 4,
          ct.description || '',
          ct.cardio_notes || '',
          ct.days_json || '[]',
          req.admin!.id,
        );
      }
    }

    if (Array.isArray(data.food_plan_templates)) {
      const insFt = db.prepare(
        'INSERT INTO food_plan_templates (title, goal, target_calories, target_protein, target_carbs, target_fats, water_liters, supplements, description, meals_json, created_by_admin_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      );
      for (const ft of data.food_plan_templates) {
        insFt.run(
          ft.title || 'Meal Plan Template',
          ft.goal || 'Fat Loss',
          Number(ft.target_calories) || 2200,
          Number(ft.target_protein) || 170,
          Number(ft.target_carbs) || 220,
          Number(ft.target_fats) || 65,
          Number(ft.water_liters) || 3.5,
          ft.supplements || '',
          ft.description || '',
          ft.meals_json || '[]',
          req.admin!.id,
        );
      }
    }

    // Remap player IDs cleanly on import
    const playerIdMap = new Map<number, number>();
    const insPlayer = db.prepare(
      `INSERT INTO players (
        player_code, full_name, gender, age, phone, social_platform, social_handle,
        height_cm, start_weight_kg, current_weight_kg, target_weight_kg, body_fat_pct,
        goal, activity_level, training_location, status, medical_alert, coach_summary,
        assigned_admin_id, created_by_admin_id, joined_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    for (const p of data.players) {
      let code = String(p.player_code || `ZG-${Date.now()}`);
      if (db.prepare('SELECT 1 FROM players WHERE player_code = ?').get(code)) {
        code = `${code}-${Math.floor(Math.random() * 900 + 100)}`;
      }
      const resInsert = insPlayer.run(
        code,
        p.full_name || 'Player',
        p.gender || 'male',
        p.age ?? null,
        p.phone || '',
        p.social_platform || 'Instagram',
        p.social_handle || '',
        p.height_cm ?? null,
        p.start_weight_kg ?? null,
        p.current_weight_kg ?? null,
        p.target_weight_kg ?? null,
        p.body_fat_pct ?? null,
        p.goal || 'Muscle Gain',
        p.activity_level || 'Moderate',
        p.training_location || 'Commercial Gym',
        p.status || 'Active',
        p.medical_alert || '',
        p.coach_summary || '',
        req.admin!.id,
        req.admin!.id,
        p.joined_at || new Date().toISOString().slice(0, 10),
      );
      const newPid = Number(resInsert.lastInsertRowid);
      if (p.avatar_base64 && typeof p.avatar_base64 === 'string') {
        const avDir = path.join(UPLOADS_DIR, 'avatars');
        fs.mkdirSync(avDir, { recursive: true });
        const rawExt = path.extname(String(p.avatar_filename || '')).toLowerCase();
        const ext = ['.jpg', '.jpeg', '.png', '.webp', '.svg'].includes(rawExt) ? rawExt : '.jpg';
        const avFile = `players-${newPid}-${Date.now()}${ext}`;
        const buf = Buffer.from(p.avatar_base64, 'base64');
        fs.writeFileSync(path.join(avDir, avFile), buf);
        db.prepare('UPDATE players SET avatar_filename = ?, avatar_mime = ? WHERE id = ?').run(
          `avatars/${avFile}`,
          p.avatar_mime || (ext === '.svg' ? 'image/svg+xml' : 'image/jpeg'),
          newPid,
        );
      }
      if (p.id !== undefined) {
        playerIdMap.set(Number(p.id), newPid);
      }
    }

    if (Array.isArray(data.player_answers)) {
      const insAns = db.prepare(
        'INSERT OR REPLACE INTO player_answers (player_id, question_number, answer, is_flagged, updated_by_admin_id) VALUES (?, ?, ?, ?, ?)',
      );
      for (const a of data.player_answers) {
        const mappedPid = playerIdMap.get(Number(a.player_id));
        if (!mappedPid) continue;
        insAns.run(mappedPid, Number(a.question_number), a.answer || '', a.is_flagged ? 1 : 0, req.admin!.id);
      }
    }

    if (Array.isArray(data.player_checkins)) {
      const insChk = db.prepare(
        `INSERT INTO player_checkins (player_id, checkin_date, weight_kg, body_fat_pct, chest_cm, waist_cm, hips_cm, arms_cm, thighs_cm, adherence_score, notes, recorded_by_admin_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const c of data.player_checkins) {
        const mappedPid = playerIdMap.get(Number(c.player_id));
        if (!mappedPid) continue;
        insChk.run(
          mappedPid,
          c.checkin_date || new Date().toISOString().slice(0, 10),
          c.weight_kg ?? null,
          c.body_fat_pct ?? null,
          c.chest_cm ?? null,
          c.waist_cm ?? null,
          c.hips_cm ?? null,
          c.arms_cm ?? null,
          c.thighs_cm ?? null,
          c.adherence_score ?? null,
          c.notes || '',
          req.admin!.id,
        );
      }
    }

    if (Array.isArray(data.player_notes)) {
      const insNote = db.prepare(
        'INSERT INTO player_notes (player_id, category, title, content, is_pinned, author_admin_id) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const n of data.player_notes) {
        const mappedPid = playerIdMap.get(Number(n.player_id));
        if (!mappedPid) continue;
        insNote.run(mappedPid, n.category || 'General', n.title || '', n.content || '', n.is_pinned ? 1 : 0, req.admin!.id);
      }
    }

    if (Array.isArray(data.player_courses)) {
      const insCourse = db.prepare(
        `INSERT INTO player_courses (player_id, title, goal, level, days_per_week, start_date, duration_weeks, cardio_notes, coach_notes, days_json, is_active, created_by_admin_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const c of data.player_courses) {
        const mappedPid = playerIdMap.get(Number(c.player_id));
        if (!mappedPid) continue;
        insCourse.run(
          mappedPid,
          c.title || 'Course',
          c.goal || '',
          c.level || 'Intermediate',
          Number(c.days_per_week) || 4,
          c.start_date || new Date().toISOString().slice(0, 10),
          Number(c.duration_weeks) || 8,
          c.cardio_notes || '',
          c.coach_notes || '',
          c.days_json || '[]',
          c.is_active ? 1 : 0,
          req.admin!.id,
        );
      }
    }

    if (Array.isArray(data.player_food_plans)) {
      const insFp = db.prepare(
        `INSERT INTO player_food_plans (player_id, title, goal, start_date, target_calories, target_protein, target_carbs, target_fats, water_liters, supplements, coach_notes, meals_json, is_active, created_by_admin_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const f of data.player_food_plans) {
        const mappedPid = playerIdMap.get(Number(f.player_id));
        if (!mappedPid) continue;
        insFp.run(
          mappedPid,
          f.title || 'Food Plan',
          f.goal || '',
          f.start_date || new Date().toISOString().slice(0, 10),
          Number(f.target_calories) || 2200,
          Number(f.target_protein) || 170,
          Number(f.target_carbs) || 220,
          Number(f.target_fats) || 65,
          Number(f.water_liters) || 3.5,
          f.supplements || '',
          f.coach_notes || '',
          f.meals_json || '[]',
          f.is_active ? 1 : 0,
          req.admin!.id,
        );
      }
    }

    if (Array.isArray(data.player_photos)) {
      const insPhoto = db.prepare(
        `INSERT INTO player_photos (player_id, filename, original_name, mime_type, size_bytes, pose, taken_date, weight_kg, notes, uploaded_by_admin_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const ph of data.player_photos) {
        const mappedPid = playerIdMap.get(Number(ph.player_id));
        if (!mappedPid || !ph.base64Data) continue;
        const safeBaseName = path.basename(String(ph.filename || 'photo.jpg')).replace(/[^a-zA-Z0-9._-]/g, '_');
        const dir = path.join(UPLOADS_DIR, 'players', String(mappedPid));
        fs.mkdirSync(dir, { recursive: true });
        const diskFile = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safeBaseName}`;
        const buf = Buffer.from(String(ph.base64Data), 'base64');
        fs.writeFileSync(path.join(dir, diskFile), buf);
        insPhoto.run(
          mappedPid,
          `players/${mappedPid}/${diskFile}`,
          ph.original_name || safeBaseName,
          ph.mime_type || 'image/jpeg',
          buf.length,
          ph.pose || 'Front',
          ph.taken_date || new Date().toISOString().slice(0, 10),
          ph.weight_kg ?? null,
          ph.notes || '',
          req.admin!.id,
        );
      }
    }

    if (mode === 'replace') {
      setSetting(db, 'seeded_kurdish_7', 'true');
    }
    db.exec('COMMIT');
    res.json({ ok: true, importedPlayers: playerIdMap.size });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: (err as Error).message || 'Failed to restore backup.' });
  }
});

// Reset Demo Data (Demo Mode only)
router.post('/demo-reset', requireOwner, (_req, res) => {
  if (!DEMO_MODE) {
    res.status(403).json({ error: 'Demo reset is only available when DEMO_MODE=true.' });
    return;
  }
  const db = getDb();
  seedDemoData(db, true);
  res.json({ ok: true });
});

export default router;

