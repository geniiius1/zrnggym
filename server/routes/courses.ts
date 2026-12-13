import { Router } from 'express';
import { getDb } from '../db/database';
import { requireAuth } from '../middleware/auth';
import { cleanString, safeJsonParse, toNullableInt, toPositiveInt } from '../utils/validation';

const router = Router();
router.use(requireAuth);

// Exercises Library
router.get('/exercises', (req, res) => {
  const db = getDb();
  const q = cleanString(req.query.q, 100);
  const muscle = cleanString(req.query.muscle, 50);

  const where: string[] = [];
  const params: string[] = [];
  if (q) {
    where.push('(name LIKE ? OR muscle_group LIKE ? OR equipment LIKE ?)');
    const p = `%${q}%`;
    params.push(p, p, p);
  }
  if (muscle && muscle !== 'All') {
    where.push('muscle_group = ?');
    params.push(muscle);
  }

  const sql = `SELECT * FROM exercises ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY muscle_group ASC, name ASC`;
  res.json({ exercises: db.prepare(sql).all(...params) });
});

router.post('/exercises', (req, res) => {
  const name = cleanString(req.body?.name, 120);
  const muscleGroup = cleanString(req.body?.muscleGroup, 60) || 'Chest';
  if (!name) {
    res.status(400).json({ error: 'Exercise name is required.' });
    return;
  }

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO exercises (name, muscle_group, equipment, default_sets, default_reps, default_rest, cues)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      name,
      muscleGroup,
      cleanString(req.body?.equipment, 60) || 'Gym',
      cleanString(req.body?.defaultSets, 20) || '3',
      cleanString(req.body?.defaultReps, 30) || '10-12',
      cleanString(req.body?.defaultRest, 30) || '90s',
      cleanString(req.body?.cues, 500),
    );

  res.status(201).json({
    exercise: db.prepare('SELECT * FROM exercises WHERE id = ?').get(Number(result.lastInsertRowid)),
  });
});

router.delete('/exercises/:id', (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid exercise ID.' });
    return;
  }
  const db = getDb();
  const result = db.prepare('DELETE FROM exercises WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Exercise not found.' });
    return;
  }
  res.json({ ok: true });
});

// Course Templates
router.get('/templates', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ct.*, a.full_name AS created_by_name
       FROM course_templates ct
       LEFT JOIN admins a ON a.id = ct.created_by_admin_id
       ORDER BY ct.updated_at DESC, ct.id DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  const templates = rows.map((r) => ({
    ...r,
    days: safeJsonParse(r.days_json as string, []),
  }));

  res.json({ templates });
});

router.post('/templates', (req, res) => {
  const title = cleanString(req.body?.title, 140);
  if (!title) {
    res.status(400).json({ error: 'Course template title is required.' });
    return;
  }
  const days = Array.isArray(req.body?.days) ? req.body.days : [];
  const daysPerWeek = toNullableInt(req.body?.daysPerWeek) || days.length || 4;

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO course_templates (title, goal, level, days_per_week, description, cardio_notes, days_json, created_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      title,
      cleanString(req.body?.goal, 60) || 'Hypertrophy',
      cleanString(req.body?.level, 40) || 'Intermediate',
      daysPerWeek,
      cleanString(req.body?.description, 1000),
      cleanString(req.body?.cardioNotes, 1000),
      JSON.stringify(days),
      req.admin!.id,
    );

  const created = db.prepare('SELECT * FROM course_templates WHERE id = ?').get(Number(result.lastInsertRowid)) as Record<
    string,
    unknown
  >;
  res.status(201).json({
    template: {
      ...created,
      days: safeJsonParse(created.days_json as string, []),
    },
  });
});

router.put('/templates/:id', (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid template ID.' });
    return;
  }

  const title = cleanString(req.body?.title, 140);
  if (!title) {
    res.status(400).json({ error: 'Course template title is required.' });
    return;
  }
  const days = Array.isArray(req.body?.days) ? req.body.days : [];
  const daysPerWeek = toNullableInt(req.body?.daysPerWeek) || days.length || 4;

  const db = getDb();
  const result = db
    .prepare(
      `UPDATE course_templates
       SET title = ?, goal = ?, level = ?, days_per_week = ?, description = ?, cardio_notes = ?, days_json = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(
      title,
      cleanString(req.body?.goal, 60) || 'Hypertrophy',
      cleanString(req.body?.level, 40) || 'Intermediate',
      daysPerWeek,
      cleanString(req.body?.description, 1000),
      cleanString(req.body?.cardioNotes, 1000),
      JSON.stringify(days),
      id,
    );

  if (result.changes === 0) {
    res.status(404).json({ error: 'Template not found.' });
    return;
  }

  const updated = db.prepare('SELECT * FROM course_templates WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({
    template: {
      ...updated,
      days: safeJsonParse(updated.days_json as string, []),
    },
  });
});

router.delete('/templates/:id', (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid template ID.' });
    return;
  }
  const db = getDb();
  const result = db.prepare('DELETE FROM course_templates WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Template not found.' });
    return;
  }
  res.json({ ok: true });
});

// Player Courses
router.post('/player/:playerId', (req, res) => {
  const playerId = toPositiveInt(req.params.playerId);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const title = cleanString(req.body?.title, 150);
  if (!title) {
    res.status(400).json({ error: 'Course title is required.' });
    return;
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM players WHERE id = ?').get(playerId);
  if (!exists) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const days = Array.isArray(req.body?.days) ? req.body.days : [];
  const daysPerWeek = toNullableInt(req.body?.daysPerWeek) || days.length || 4;
  const setActive = req.body?.isActive !== false;

  db.exec('BEGIN');
  try {
    if (setActive) {
      db.prepare('UPDATE player_courses SET is_active = 0 WHERE player_id = ?').run(playerId);
    }
    const result = db
      .prepare(
        `INSERT INTO player_courses (
          player_id, title, goal, level, days_per_week, start_date, duration_weeks, cardio_notes, coach_notes, days_json, is_active, source_template_id, created_by_admin_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        playerId,
        title,
        cleanString(req.body?.goal, 60),
        cleanString(req.body?.level, 40) || 'Intermediate',
        daysPerWeek,
        cleanString(req.body?.startDate, 20) || new Date().toISOString().slice(0, 10),
        toNullableInt(req.body?.durationWeeks) ?? 8,
        cleanString(req.body?.cardioNotes, 1000),
        cleanString(req.body?.coachNotes, 2000),
        JSON.stringify(days),
        setActive ? 1 : 0,
        toPositiveInt(req.body?.sourceTemplateId),
        req.admin!.id,
      );

    db.prepare("UPDATE players SET status = CASE WHEN status = 'Intake Pending' THEN 'Active' ELSE status END, updated_at = datetime('now') WHERE id = ?").run(
      playerId,
    );
    db.exec('COMMIT');

    const created = db
      .prepare(
        `SELECT pc.*, a.full_name AS created_by_name
         FROM player_courses pc
         LEFT JOIN admins a ON a.id = pc.created_by_admin_id
         WHERE pc.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

    res.status(201).json({
      course: {
        ...created,
        days: safeJsonParse(created.days_json as string, []),
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.post('/player/:playerId/from-template/:templateId', (req, res) => {
  const playerId = toPositiveInt(req.params.playerId);
  const templateId = toPositiveInt(req.params.templateId);
  if (!playerId || !templateId) {
    res.status(400).json({ error: 'Invalid player or template ID.' });
    return;
  }

  const db = getDb();
  const player = db.prepare('SELECT id, full_name FROM players WHERE id = ?').get(playerId) as
    | { id: number; full_name: string }
    | undefined;
  const tpl = db.prepare('SELECT * FROM course_templates WHERE id = ?').get(templateId) as
    | {
        id: number;
        title: string;
        goal: string;
        level: string;
        days_per_week: number;
        cardio_notes: string;
        days_json: string;
      }
    | undefined;

  if (!player || !tpl) {
    res.status(404).json({ error: 'Player or course template not found.' });
    return;
  }

  const firstName = player.full_name.split(/\s+/)[0] || player.full_name;
  const customTitle = cleanString(req.body?.title, 150) || `${firstName} · ${tpl.title}`;

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE player_courses SET is_active = 0 WHERE player_id = ?').run(playerId);
    const result = db
      .prepare(
        `INSERT INTO player_courses (
          player_id, title, goal, level, days_per_week, start_date, duration_weeks, cardio_notes, coach_notes, days_json, is_active, source_template_id, created_by_admin_id
        ) VALUES (?, ?, ?, ?, ?, ?, 8, ?, '', ?, 1, ?, ?)`,
      )
      .run(
        playerId,
        customTitle,
        tpl.goal,
        tpl.level,
        tpl.days_per_week,
        new Date().toISOString().slice(0, 10),
        tpl.cardio_notes,
        tpl.days_json,
        tpl.id,
        req.admin!.id,
      );

    db.prepare("UPDATE players SET status = CASE WHEN status = 'Intake Pending' THEN 'Active' ELSE status END, updated_at = datetime('now') WHERE id = ?").run(
      playerId,
    );
    db.exec('COMMIT');

    const created = db
      .prepare(
        `SELECT pc.*, a.full_name AS created_by_name
         FROM player_courses pc
         LEFT JOIN admins a ON a.id = pc.created_by_admin_id
         WHERE pc.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

    res.status(201).json({
      course: {
        ...created,
        days: safeJsonParse(created.days_json as string, []),
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.put('/player/:playerId/:courseId', (req, res) => {
  const playerId = toPositiveInt(req.params.playerId);
  const courseId = toPositiveInt(req.params.courseId);
  if (!playerId || !courseId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM player_courses WHERE id = ? AND player_id = ?')
    .get(courseId, playerId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Player course not found.' });
    return;
  }

  const title = cleanString(req.body?.title, 150) || (existing.title as string);
  const days = Array.isArray(req.body?.days)
    ? req.body.days
    : safeJsonParse(existing.days_json as string, []);
  const daysPerWeek = toNullableInt(req.body?.daysPerWeek) || days.length || Number(existing.days_per_week) || 4;
  const makeActive = req.body?.isActive === true || req.body?.isActive === 1;

  db.exec('BEGIN');
  try {
    if (makeActive) {
      db.prepare('UPDATE player_courses SET is_active = 0 WHERE player_id = ?').run(playerId);
    }
    db.prepare(
      `UPDATE player_courses
       SET title = ?, goal = ?, level = ?, days_per_week = ?, start_date = ?, duration_weeks = ?,
           cardio_notes = ?, coach_notes = ?, days_json = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ? AND player_id = ?`,
    ).run(
      title,
      req.body?.goal !== undefined ? cleanString(req.body.goal, 60) : (existing.goal as string),
      req.body?.level !== undefined ? cleanString(req.body.level, 40) : (existing.level as string),
      daysPerWeek,
      req.body?.startDate !== undefined ? cleanString(req.body.startDate, 20) : (existing.start_date as string),
      req.body?.durationWeeks !== undefined
        ? toNullableInt(req.body.durationWeeks) ?? 8
        : (existing.duration_weeks as number),
      req.body?.cardioNotes !== undefined ? cleanString(req.body.cardioNotes, 1000) : (existing.cardio_notes as string),
      req.body?.coachNotes !== undefined ? cleanString(req.body.coachNotes, 2000) : (existing.coach_notes as string),
      JSON.stringify(days),
      req.body?.isActive !== undefined ? (makeActive ? 1 : 0) : (existing.is_active as number),
      courseId,
      playerId,
    );
    db.prepare("UPDATE players SET updated_at = datetime('now') WHERE id = ?").run(playerId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const updated = db
    .prepare(
      `SELECT pc.*, a.full_name AS created_by_name
       FROM player_courses pc
       LEFT JOIN admins a ON a.id = pc.created_by_admin_id
       WHERE pc.id = ?`,
    )
    .get(courseId) as Record<string, unknown>;

  res.json({
    course: {
      ...updated,
      days: safeJsonParse(updated.days_json as string, []),
    },
  });
});

router.delete('/player/:playerId/:courseId', (req, res) => {
  const playerId = toPositiveInt(req.params.playerId);
  const courseId = toPositiveInt(req.params.courseId);
  if (!playerId || !courseId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  const db = getDb();
  const target = db
    .prepare('SELECT is_active FROM player_courses WHERE id = ? AND player_id = ?')
    .get(courseId, playerId) as { is_active: number } | undefined;
  if (!target) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  db.prepare('DELETE FROM player_courses WHERE id = ? AND player_id = ?').run(courseId, playerId);
  if (target.is_active === 1) {
    const fallback = db
      .prepare('SELECT id FROM player_courses WHERE player_id = ? ORDER BY id DESC LIMIT 1')
      .get(playerId) as { id: number } | undefined;
    if (fallback) {
      db.prepare('UPDATE player_courses SET is_active = 1 WHERE id = ?').run(fallback.id);
    }
  }
  db.prepare("UPDATE players SET updated_at = datetime('now') WHERE id = ?").run(playerId);
  res.json({ ok: true });
});

export default router;

