import { Router } from 'express';
import { getDb } from '../db/database';
import { requireAuth } from '../middleware/auth';
import { cleanString, safeJsonParse, toNullableFloat, toNullableInt, toPositiveInt } from '../utils/validation';

const router = Router();
router.use(requireAuth);

// Master Food Items Library
router.get('/foods', (req, res) => {
  const db = getDb();
  const q = cleanString(req.query.q, 100);
  const category = cleanString(req.query.category, 50);

  const where: string[] = [];
  const params: string[] = [];
  if (q) {
    where.push('(name LIKE ? OR category LIKE ? OR notes LIKE ?)');
    const p = `%${q}%`;
    params.push(p, p, p);
  }
  if (category && category !== 'All') {
    where.push('category = ?');
    params.push(category);
  }

  const sql = `SELECT * FROM foods ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY category ASC, name ASC`;
  res.json({ foods: db.prepare(sql).all(...params) });
});

router.post('/foods', (req, res) => {
  const name = cleanString(req.body?.name, 120);
  if (!name) {
    res.status(400).json({ error: 'Food name is required.' });
    return;
  }

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO foods (name, category, serving_label, calories, protein_g, carbs_g, fats_g, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      name,
      cleanString(req.body?.category, 50) || 'Protein',
      cleanString(req.body?.servingLabel, 60) || '100g',
      toNullableFloat(req.body?.calories) ?? 0,
      toNullableFloat(req.body?.proteinG) ?? 0,
      toNullableFloat(req.body?.carbsG) ?? 0,
      toNullableFloat(req.body?.fatsG) ?? 0,
      cleanString(req.body?.notes, 500),
    );

  res.status(201).json({
    food: db.prepare('SELECT * FROM foods WHERE id = ?').get(Number(result.lastInsertRowid)),
  });
});

router.delete('/foods/:id', (req, res) => {
  const id = toPositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid food ID.' });
    return;
  }
  const db = getDb();
  const result = db.prepare('DELETE FROM foods WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Food item not found.' });
    return;
  }
  res.json({ ok: true });
});

// Food Plan Templates
router.get('/templates', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ft.*, a.full_name AS created_by_name
       FROM food_plan_templates ft
       LEFT JOIN admins a ON a.id = ft.created_by_admin_id
       ORDER BY ft.updated_at DESC, ft.id DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  const templates = rows.map((r) => ({
    ...r,
    meals: safeJsonParse(r.meals_json as string, []),
  }));

  res.json({ templates });
});

router.post('/templates', (req, res) => {
  const title = cleanString(req.body?.title, 140);
  if (!title) {
    res.status(400).json({ error: 'Food plan template title is required.' });
    return;
  }

  const meals = Array.isArray(req.body?.meals) ? req.body.meals : [];
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO food_plan_templates (
        title, goal, target_calories, target_protein, target_carbs, target_fats, water_liters, supplements, description, meals_json, created_by_admin_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      title,
      cleanString(req.body?.goal, 60) || 'Fat Loss',
      toNullableInt(req.body?.targetCalories) ?? 2200,
      toNullableInt(req.body?.targetProtein) ?? 170,
      toNullableInt(req.body?.targetCarbs) ?? 220,
      toNullableInt(req.body?.targetFats) ?? 65,
      toNullableFloat(req.body?.waterLiters) ?? 3.5,
      cleanString(req.body?.supplements, 1000),
      cleanString(req.body?.description, 1000),
      JSON.stringify(meals),
      req.admin!.id,
    );

  const created = db
    .prepare('SELECT * FROM food_plan_templates WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

  res.status(201).json({
    template: {
      ...created,
      meals: safeJsonParse(created.meals_json as string, []),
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
    res.status(400).json({ error: 'Food plan template title is required.' });
    return;
  }

  const meals = Array.isArray(req.body?.meals) ? req.body.meals : [];
  const db = getDb();
  const result = db
    .prepare(
      `UPDATE food_plan_templates
       SET title = ?, goal = ?, target_calories = ?, target_protein = ?, target_carbs = ?, target_fats = ?,
           water_liters = ?, supplements = ?, description = ?, meals_json = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(
      title,
      cleanString(req.body?.goal, 60) || 'Fat Loss',
      toNullableInt(req.body?.targetCalories) ?? 2200,
      toNullableInt(req.body?.targetProtein) ?? 170,
      toNullableInt(req.body?.targetCarbs) ?? 220,
      toNullableInt(req.body?.targetFats) ?? 65,
      toNullableFloat(req.body?.waterLiters) ?? 3.5,
      cleanString(req.body?.supplements, 1000),
      cleanString(req.body?.description, 1000),
      JSON.stringify(meals),
      id,
    );

  if (result.changes === 0) {
    res.status(404).json({ error: 'Food plan template not found.' });
    return;
  }

  const updated = db.prepare('SELECT * FROM food_plan_templates WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({
    template: {
      ...updated,
      meals: safeJsonParse(updated.meals_json as string, []),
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
  const result = db.prepare('DELETE FROM food_plan_templates WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Template not found.' });
    return;
  }
  res.json({ ok: true });
});

// Player Food Plans
router.post('/player/:playerId', (req, res) => {
  const playerId = toPositiveInt(req.params.playerId);
  if (!playerId) {
    res.status(400).json({ error: 'Invalid player ID.' });
    return;
  }

  const title = cleanString(req.body?.title, 150);
  if (!title) {
    res.status(400).json({ error: 'Food plan title is required.' });
    return;
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM players WHERE id = ?').get(playerId);
  if (!exists) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const meals = Array.isArray(req.body?.meals) ? req.body.meals : [];
  const setActive = req.body?.isActive !== false;

  db.exec('BEGIN');
  try {
    if (setActive) {
      db.prepare('UPDATE player_food_plans SET is_active = 0 WHERE player_id = ?').run(playerId);
    }
    const result = db
      .prepare(
        `INSERT INTO player_food_plans (
          player_id, title, goal, start_date, target_calories, target_protein, target_carbs, target_fats,
          water_liters, supplements, coach_notes, meals_json, is_active, source_template_id, created_by_admin_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        playerId,
        title,
        cleanString(req.body?.goal, 60),
        cleanString(req.body?.startDate, 20) || new Date().toISOString().slice(0, 10),
        toNullableInt(req.body?.targetCalories) ?? 2200,
        toNullableInt(req.body?.targetProtein) ?? 170,
        toNullableInt(req.body?.targetCarbs) ?? 220,
        toNullableInt(req.body?.targetFats) ?? 65,
        toNullableFloat(req.body?.waterLiters) ?? 3.5,
        cleanString(req.body?.supplements, 1000),
        cleanString(req.body?.coachNotes, 2000),
        JSON.stringify(meals),
        setActive ? 1 : 0,
        toPositiveInt(req.body?.sourceTemplateId),
        req.admin!.id,
      );

    db.prepare(
      "UPDATE players SET status = CASE WHEN status = 'Intake Pending' THEN 'Active' ELSE status END, updated_at = datetime('now') WHERE id = ?",
    ).run(playerId);
    db.exec('COMMIT');

    const created = db
      .prepare(
        `SELECT pf.*, a.full_name AS created_by_name
         FROM player_food_plans pf
         LEFT JOIN admins a ON a.id = pf.created_by_admin_id
         WHERE pf.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

    res.status(201).json({
      foodPlan: {
        ...created,
        meals: safeJsonParse(created.meals_json as string, []),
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
  const tpl = db.prepare('SELECT * FROM food_plan_templates WHERE id = ?').get(templateId) as
    | {
        id: number;
        title: string;
        goal: string;
        target_calories: number;
        target_protein: number;
        target_carbs: number;
        target_fats: number;
        water_liters: number;
        supplements: string;
        meals_json: string;
      }
    | undefined;

  if (!player || !tpl) {
    res.status(404).json({ error: 'Player or food plan template not found.' });
    return;
  }

  const firstName = player.full_name.split(/\s+/)[0] || player.full_name;
  const customTitle = cleanString(req.body?.title, 150) || `${firstName} · ${tpl.title}`;

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE player_food_plans SET is_active = 0 WHERE player_id = ?').run(playerId);
    const result = db
      .prepare(
        `INSERT INTO player_food_plans (
          player_id, title, goal, start_date, target_calories, target_protein, target_carbs, target_fats,
          water_liters, supplements, coach_notes, meals_json, is_active, source_template_id, created_by_admin_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, 1, ?, ?)`,
      )
      .run(
        playerId,
        customTitle,
        tpl.goal,
        new Date().toISOString().slice(0, 10),
        tpl.target_calories,
        tpl.target_protein,
        tpl.target_carbs,
        tpl.target_fats,
        tpl.water_liters,
        tpl.supplements,
        tpl.meals_json,
        tpl.id,
        req.admin!.id,
      );

    db.prepare(
      "UPDATE players SET status = CASE WHEN status = 'Intake Pending' THEN 'Active' ELSE status END, updated_at = datetime('now') WHERE id = ?",
    ).run(playerId);
    db.exec('COMMIT');

    const created = db
      .prepare(
        `SELECT pf.*, a.full_name AS created_by_name
         FROM player_food_plans pf
         LEFT JOIN admins a ON a.id = pf.created_by_admin_id
         WHERE pf.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

    res.status(201).json({
      foodPlan: {
        ...created,
        meals: safeJsonParse(created.meals_json as string, []),
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.put('/player/:playerId/:planId', (req, res) => {
  const playerId = toPositiveInt(req.params.playerId);
  const planId = toPositiveInt(req.params.planId);
  if (!playerId || !planId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM player_food_plans WHERE id = ? AND player_id = ?')
    .get(planId, playerId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Player food plan not found.' });
    return;
  }

  const title = cleanString(req.body?.title, 150) || (existing.title as string);
  const meals = Array.isArray(req.body?.meals)
    ? req.body.meals
    : safeJsonParse(existing.meals_json as string, []);
  const makeActive = req.body?.isActive === true || req.body?.isActive === 1;

  db.exec('BEGIN');
  try {
    if (makeActive) {
      db.prepare('UPDATE player_food_plans SET is_active = 0 WHERE player_id = ?').run(playerId);
    }
    db.prepare(
      `UPDATE player_food_plans
       SET title = ?, goal = ?, start_date = ?, target_calories = ?, target_protein = ?, target_carbs = ?,
           target_fats = ?, water_liters = ?, supplements = ?, coach_notes = ?, meals_json = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ? AND player_id = ?`,
    ).run(
      title,
      req.body?.goal !== undefined ? cleanString(req.body.goal, 60) : (existing.goal as string),
      req.body?.startDate !== undefined ? cleanString(req.body.startDate, 20) : (existing.start_date as string),
      req.body?.targetCalories !== undefined
        ? toNullableInt(req.body.targetCalories) ?? 2200
        : (existing.target_calories as number),
      req.body?.targetProtein !== undefined
        ? toNullableInt(req.body.targetProtein) ?? 170
        : (existing.target_protein as number),
      req.body?.targetCarbs !== undefined
        ? toNullableInt(req.body.targetCarbs) ?? 220
        : (existing.target_carbs as number),
      req.body?.targetFats !== undefined
        ? toNullableInt(req.body.targetFats) ?? 65
        : (existing.target_fats as number),
      req.body?.waterLiters !== undefined
        ? toNullableFloat(req.body.waterLiters) ?? 3.5
        : (existing.water_liters as number),
      req.body?.supplements !== undefined ? cleanString(req.body.supplements, 1000) : (existing.supplements as string),
      req.body?.coachNotes !== undefined ? cleanString(req.body.coachNotes, 2000) : (existing.coach_notes as string),
      JSON.stringify(meals),
      req.body?.isActive !== undefined ? (makeActive ? 1 : 0) : (existing.is_active as number),
      planId,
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
      `SELECT pf.*, a.full_name AS created_by_name
       FROM player_food_plans pf
       LEFT JOIN admins a ON a.id = pf.created_by_admin_id
       WHERE pf.id = ?`,
    )
    .get(planId) as Record<string, unknown>;

  res.json({
    foodPlan: {
      ...updated,
      meals: safeJsonParse(updated.meals_json as string, []),
    },
  });
});

router.delete('/player/:playerId/:planId', (req, res) => {
  const playerId = toPositiveInt(req.params.playerId);
  const planId = toPositiveInt(req.params.planId);
  if (!playerId || !planId) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  const db = getDb();
  const target = db
    .prepare('SELECT is_active FROM player_food_plans WHERE id = ? AND player_id = ?')
    .get(planId, playerId) as { is_active: number } | undefined;
  if (!target) {
    res.status(404).json({ error: 'Food plan not found.' });
    return;
  }
  db.prepare('DELETE FROM player_food_plans WHERE id = ? AND player_id = ?').run(planId, playerId);
  if (target.is_active === 1) {
    const fallback = db
      .prepare('SELECT id FROM player_food_plans WHERE player_id = ? ORDER BY id DESC LIMIT 1')
      .get(playerId) as { id: number } | undefined;
    if (fallback) {
      db.prepare('UPDATE player_food_plans SET is_active = 1 WHERE id = ?').run(fallback.id);
    }
  }
  db.prepare("UPDATE players SET updated_at = datetime('now') WHERE id = ?").run(playerId);
  res.json({ ok: true });
});

export default router;

