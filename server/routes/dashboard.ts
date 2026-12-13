import { Router } from 'express';
import { getDb } from '../db/database';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', (_req, res) => {
  const db = getDb();

  const stats = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM players) AS totalPlayers,
         (SELECT COUNT(*) FROM players WHERE status = 'Active') AS activePlayers,
         (SELECT COUNT(*) FROM players p
          WHERE p.status IN ('Intake Pending', 'Needs Update')
             OR NOT EXISTS (SELECT 1 FROM player_courses pc WHERE pc.player_id = p.id AND pc.is_active = 1)
             OR NOT EXISTS (SELECT 1 FROM player_food_plans pf WHERE pf.player_id = p.id AND pf.is_active = 1)
         ) AS pendingIntake,
         (SELECT COUNT(*) FROM player_photos) AS totalPhotos,
         (SELECT COUNT(*) FROM course_templates) AS courseTemplatesCount,
         (SELECT COUNT(*) FROM food_plan_templates) AS foodTemplatesCount,
         (SELECT COUNT(*) FROM admins WHERE is_active = 1) AS adminsCount`,
    )
    .get() as {
    totalPlayers: number;
    activePlayers: number;
    pendingIntake: number;
    totalPhotos: number;
    courseTemplatesCount: number;
    foodTemplatesCount: number;
    adminsCount: number;
  };

  const recentPlayers = db
    .prepare(
      `SELECT
         p.id, p.player_code, p.full_name, p.gender, p.social_platform, p.social_handle, p.avatar_filename,
         p.current_weight_kg, p.height_cm, p.goal, p.status, p.joined_at, p.updated_at,
         a.full_name AS assigned_coach_name,
         (SELECT id FROM player_photos pp WHERE pp.player_id = p.id ORDER BY pp.taken_date DESC, pp.id DESC LIMIT 1) AS latest_photo_id,
         (SELECT COUNT(*) FROM player_answers pa WHERE pa.player_id = p.id AND TRIM(pa.answer) != '') AS answered_count,
         (SELECT COUNT(*) FROM player_photos pp WHERE pp.player_id = p.id) AS photos_count,
         (SELECT COUNT(*) FROM player_courses pc WHERE pc.player_id = p.id AND pc.is_active = 1) AS has_course,
         (SELECT COUNT(*) FROM player_food_plans pf WHERE pf.player_id = p.id AND pf.is_active = 1) AS has_food_plan
       FROM players p
       LEFT JOIN admins a ON a.id = p.assigned_admin_id
       ORDER BY p.updated_at DESC, p.id DESC
       LIMIT 8`,
    )
    .all();

  const needsAttention = db
    .prepare(
      `SELECT
         p.id, p.player_code, p.full_name, p.social_platform, p.social_handle, p.avatar_filename, p.status, p.goal, p.joined_at,
         (SELECT id FROM player_photos pp WHERE pp.player_id = p.id ORDER BY pp.taken_date DESC, pp.id DESC LIMIT 1) AS latest_photo_id,
         (SELECT COUNT(*) FROM player_answers pa WHERE pa.player_id = p.id AND TRIM(pa.answer) != '') AS answered_count,
         (SELECT COUNT(*) FROM player_photos pp WHERE pp.player_id = p.id) AS photos_count,
         (SELECT COUNT(*) FROM player_courses pc WHERE pc.player_id = p.id AND pc.is_active = 1) AS has_course,
         (SELECT COUNT(*) FROM player_food_plans pf WHERE pf.player_id = p.id AND pf.is_active = 1) AS has_food_plan
       FROM players p
       WHERE p.status IN ('Intake Pending', 'Needs Update')
          OR NOT EXISTS (SELECT 1 FROM player_courses pc WHERE pc.player_id = p.id AND pc.is_active = 1)
          OR NOT EXISTS (SELECT 1 FROM player_food_plans pf WHERE pf.player_id = p.id AND pf.is_active = 1)
       ORDER BY p.joined_at DESC, p.id DESC
       LIMIT 8`,
    )
    .all();

  const recentNotes = db
    .prepare(
      `SELECT n.id, n.player_id, n.category, n.title, n.content, n.is_pinned, n.created_at,
              p.full_name AS player_name, p.player_code,
              a.full_name AS author_name
       FROM player_notes n
       JOIN players p ON p.id = n.player_id
       LEFT JOIN admins a ON a.id = n.author_admin_id
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 6`,
    )
    .all();

  res.json({
    stats,
    recentPlayers,
    needsAttention,
    recentNotes,
  });
});

export default router;

