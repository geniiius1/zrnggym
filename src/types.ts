export interface AdminUser {
  id: number;
  full_name: string;
  username: string;
  email: string;
  role: 'owner' | 'admin';
  specialty: string;
  avatar_filename?: string;
  is_active: number;
  last_login_at?: string | null;
  created_at?: string;
  assigned_players_count?: number;
}

export interface GymBranding {
  gymName: string;
  gymTagline: string;
  gymPhone: string;
  gymSocial: string;
  gymAddress: string;
}

export interface IntakeQuestionDef {
  number: number;
  category: string;
  label: string;
  hint: string;
}

export interface PlayerSummary {
  id: number;
  player_code: string;
  full_name: string;
  gender: 'male' | 'female' | 'other';
  age: number | null;
  phone: string;
  social_platform: string;
  social_handle: string;
  height_cm: number | null;
  start_weight_kg: number | null;
  current_weight_kg: number | null;
  target_weight_kg: number | null;
  body_fat_pct: number | null;
  goal: string;
  activity_level: string;
  training_location: string;
  status: string;
  medical_alert: string;
  coach_summary: string;
  avatar_filename?: string;
  assigned_admin_id: number | null;
  assigned_coach_name?: string | null;
  created_by_name?: string | null;
  joined_at: string;
  created_at: string;
  updated_at: string;
  answered_count?: number;
  flagged_answers_count?: number;
  photos_count?: number;
  latest_photo_id?: number | null;
  notes_count?: number;
  active_course_id?: number | null;
  active_course_title?: string | null;
  active_food_plan_id?: number | null;
  active_food_plan_title?: string | null;
  has_course?: number;
  has_food_plan?: number;
}

export interface PlayerAnswer {
  question_number: number;
  category: string;
  label: string;
  hint: string;
  answer: string;
  is_flagged: number;
  updated_at: string | null;
  updated_by_name: string | null;
}

export interface PlayerPhoto {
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
  uploaded_by_name?: string | null;
  created_at: string;
}

export interface PlayerCheckin {
  id: number;
  player_id: number;
  checkin_date: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  arms_cm: number | null;
  thighs_cm: number | null;
  adherence_score: number | null;
  notes: string;
  recorded_by_name?: string | null;
  created_at: string;
}

export interface PlayerNote {
  id: number;
  player_id: number;
  category: string;
  title: string;
  content: string;
  is_pinned: number;
  author_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CourseExerciseItem {
  name: string;
  muscleGroup: string;
  sets: string;
  reps: string;
  rest: string;
  tempo: string;
  notes: string;
}

export interface CourseDay {
  dayNumber: number;
  title: string;
  focus: string;
  warmup: string;
  exercises: CourseExerciseItem[];
}

export interface CourseTemplate {
  id: number;
  title: string;
  goal: string;
  level: string;
  days_per_week: number;
  description: string;
  cardio_notes: string;
  days: CourseDay[];
  created_by_name?: string | null;
  updated_at: string;
}

export interface PlayerCourse {
  id: number;
  player_id: number;
  title: string;
  goal: string;
  level: string;
  days_per_week: number;
  start_date: string;
  duration_weeks: number;
  cardio_notes: string;
  coach_notes: string;
  days: CourseDay[];
  is_active: number;
  source_template_id?: number | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExerciseLibraryItem {
  id: number;
  name: string;
  muscle_group: string;
  equipment: string;
  default_sets: string;
  default_reps: string;
  default_rest: string;
  cues: string;
}

export interface MealFoodItem {
  foodName: string;
  quantityLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export interface FoodPlanMeal {
  mealNumber: number;
  name: string;
  timeHint: string;
  notes: string;
  items: MealFoodItem[];
}

export interface FoodLibraryItem {
  id: number;
  name: string;
  category: string;
  serving_label: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  notes: string;
}

export interface FoodPlanTemplate {
  id: number;
  title: string;
  goal: string;
  target_calories: number;
  target_protein: number;
  target_carbs: number;
  target_fats: number;
  water_liters: number;
  supplements: string;
  description: string;
  meals: FoodPlanMeal[];
  created_by_name?: string | null;
  updated_at: string;
}

export interface PlayerFoodPlan {
  id: number;
  player_id: number;
  title: string;
  goal: string;
  start_date: string;
  target_calories: number;
  target_protein: number;
  target_carbs: number;
  target_fats: number;
  water_liters: number;
  supplements: string;
  coach_notes: string;
  meals: FoodPlanMeal[];
  is_active: number;
  source_template_id?: number | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlayerDetailResponse {
  player: PlayerSummary;
  answers: PlayerAnswer[];
  photos: PlayerPhoto[];
  checkins: PlayerCheckin[];
  notes: PlayerNote[];
  courses: PlayerCourse[];
  foodPlans: PlayerFoodPlan[];
}

