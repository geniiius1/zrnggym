import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, ensureDataDirectories } from '../config';
import { DEFAULT_INTAKE_QUESTIONS, IntakeQuestionDef } from './defaultQuestions';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  ensureDataDirectories();
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA temp_store = MEMORY;');
  db.exec('PRAGMA cache_size = -16000;');
  initSchema(db);
  dbInstance = db;
  return db;
}

export function resetDbConnection(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors
    }
    dbInstance = null;
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin' CHECK(role IN ('owner', 'admin')),
      specialty TEXT DEFAULT '',
      avatar_filename TEXT DEFAULT '',
      avatar_mime TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      gender TEXT NOT NULL DEFAULT 'male',
      age INTEGER,
      phone TEXT DEFAULT '',
      social_platform TEXT NOT NULL DEFAULT 'Instagram',
      social_handle TEXT DEFAULT '',
      height_cm REAL,
      start_weight_kg REAL,
      current_weight_kg REAL,
      target_weight_kg REAL,
      body_fat_pct REAL,
      goal TEXT NOT NULL DEFAULT 'Muscle Gain',
      activity_level TEXT NOT NULL DEFAULT 'Moderate',
      training_location TEXT NOT NULL DEFAULT 'Commercial Gym',
      status TEXT NOT NULL DEFAULT 'Active',
      medical_alert TEXT DEFAULT '',
      coach_summary TEXT DEFAULT '',
      avatar_filename TEXT DEFAULT '',
      avatar_mime TEXT DEFAULT '',
      assigned_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      joined_at TEXT NOT NULL DEFAULT (date('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_players_status ON players(status);
    CREATE INDEX IF NOT EXISTS idx_players_name ON players(full_name);

    CREATE TABLE IF NOT EXISTS player_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      question_number INTEGER NOT NULL CHECK(question_number BETWEEN 1 AND 25),
      answer TEXT NOT NULL DEFAULT '',
      is_flagged INTEGER NOT NULL DEFAULT 0,
      updated_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(player_id, question_number)
    );

    CREATE INDEX IF NOT EXISTS idx_player_answers_player ON player_answers(player_id);

    CREATE TABLE IF NOT EXISTS player_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      pose TEXT NOT NULL DEFAULT 'Front',
      taken_date TEXT NOT NULL DEFAULT (date('now')),
      weight_kg REAL,
      notes TEXT DEFAULT '',
      uploaded_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_player_photos_player ON player_photos(player_id);

    CREATE TABLE IF NOT EXISTS player_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      checkin_date TEXT NOT NULL DEFAULT (date('now')),
      weight_kg REAL,
      body_fat_pct REAL,
      chest_cm REAL,
      waist_cm REAL,
      hips_cm REAL,
      arms_cm REAL,
      thighs_cm REAL,
      adherence_score INTEGER,
      notes TEXT DEFAULT '',
      recorded_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_player_checkins_player ON player_checkins(player_id);

    CREATE TABLE IF NOT EXISTS player_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      category TEXT NOT NULL DEFAULT 'General',
      title TEXT DEFAULT '',
      content TEXT NOT NULL,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      author_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_player_notes_player ON player_notes(player_id);

    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      muscle_group TEXT NOT NULL,
      equipment TEXT NOT NULL DEFAULT 'Gym',
      default_sets TEXT DEFAULT '3',
      default_reps TEXT DEFAULT '10-12',
      default_rest TEXT DEFAULT '90s',
      cues TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS course_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      goal TEXT NOT NULL DEFAULT 'Hypertrophy',
      level TEXT NOT NULL DEFAULT 'Intermediate',
      days_per_week INTEGER NOT NULL DEFAULT 4,
      description TEXT DEFAULT '',
      cardio_notes TEXT DEFAULT '',
      days_json TEXT NOT NULL,
      created_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS player_courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      goal TEXT DEFAULT '',
      level TEXT DEFAULT 'Intermediate',
      days_per_week INTEGER NOT NULL DEFAULT 4,
      start_date TEXT NOT NULL DEFAULT (date('now')),
      duration_weeks INTEGER DEFAULT 8,
      cardio_notes TEXT DEFAULT '',
      coach_notes TEXT DEFAULT '',
      days_json TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      source_template_id INTEGER,
      created_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_player_courses_player ON player_courses(player_id);

    CREATE TABLE IF NOT EXISTS foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Protein',
      serving_label TEXT NOT NULL DEFAULT '100g',
      calories REAL NOT NULL DEFAULT 0,
      protein_g REAL NOT NULL DEFAULT 0,
      carbs_g REAL NOT NULL DEFAULT 0,
      fats_g REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS food_plan_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      goal TEXT NOT NULL DEFAULT 'Fat Loss',
      target_calories INTEGER NOT NULL DEFAULT 2200,
      target_protein INTEGER NOT NULL DEFAULT 170,
      target_carbs INTEGER NOT NULL DEFAULT 220,
      target_fats INTEGER NOT NULL DEFAULT 65,
      water_liters REAL NOT NULL DEFAULT 3.5,
      supplements TEXT DEFAULT '',
      description TEXT DEFAULT '',
      meals_json TEXT NOT NULL,
      created_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS player_food_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      goal TEXT DEFAULT '',
      start_date TEXT NOT NULL DEFAULT (date('now')),
      target_calories INTEGER NOT NULL DEFAULT 2200,
      target_protein INTEGER NOT NULL DEFAULT 170,
      target_carbs INTEGER NOT NULL DEFAULT 220,
      target_fats INTEGER NOT NULL DEFAULT 65,
      water_liters REAL NOT NULL DEFAULT 3.5,
      supplements TEXT DEFAULT '',
      coach_notes TEXT DEFAULT '',
      meals_json TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      source_template_id INTEGER,
      created_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_player_food_plans_player ON player_food_plans(player_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_players_updated ON players(updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_players_goal ON players(goal);
    CREATE INDEX IF NOT EXISTS idx_players_admin ON players(assigned_admin_id);
    CREATE INDEX IF NOT EXISTS idx_player_answers_flagged ON player_answers(player_id, is_flagged);
    CREATE INDEX IF NOT EXISTS idx_player_photos_latest ON player_photos(player_id, taken_date DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_player_notes_created ON player_notes(created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_player_courses_player_active ON player_courses(player_id, is_active, id DESC);
    CREATE INDEX IF NOT EXISTS idx_player_food_plans_player_active ON player_food_plans(player_id, is_active, id DESC);
  `);

  ensureColumn(db, 'admins', 'avatar_filename', "TEXT DEFAULT ''");
  ensureColumn(db, 'admins', 'avatar_mime', "TEXT DEFAULT ''");
  ensureColumn(db, 'players', 'avatar_filename', "TEXT DEFAULT ''");
  ensureColumn(db, 'players', 'avatar_mime', "TEXT DEFAULT ''");
  ensureDefaultSettings(db);
}

function ensureColumn(db: DatabaseSync, table: string, column: string, ddlType: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddlType}`);
  }
}

function ensureDefaultSettings(db: DatabaseSync): void {
  const defaults: Record<string, string> = {
    gym_name: 'ZRNG GYM',
    gym_tagline: 'Performance Coaching & Nutrition Lab',
    gym_phone: '',
    gym_social: '@zrnggym',
    gym_address: '',
    intake_questions: JSON.stringify(DEFAULT_INTAKE_QUESTIONS),
  };
  const stmt = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(defaults)) {
    stmt.run(key, value);
  }
}

export function getSetting(db: DatabaseSync, key: string, fallback = ''): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

export function setSetting(db: DatabaseSync, key: string, value: string): void {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    key,
    value,
  );
}

export function getIntakeQuestions(db: DatabaseSync): IntakeQuestionDef[] {
  const raw = getSetting(db, 'intake_questions', '');
  if (!raw) return DEFAULT_INTAKE_QUESTIONS;
  try {
    const parsed = JSON.parse(raw) as IntakeQuestionDef[];
    if (Array.isArray(parsed) && parsed.length === 25) return parsed;
  } catch {
    // fallback to defaults
  }
  return DEFAULT_INTAKE_QUESTIONS;
}

export function generateNextPlayerCode(db: DatabaseSync): string {
  const row = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM players').get() as { max_id: number };
  let num = (row?.max_id || 0) + 1;
  while (true) {
    const code = `ZG-${String(num).padStart(4, '0')}`;
    const existing = db.prepare('SELECT 1 FROM players WHERE player_code = ?').get(code);
    if (!existing) return code;
    num += 1;
  }
}

