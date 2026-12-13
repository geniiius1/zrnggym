import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { UPLOADS_DIR } from '../config';
import { hashPassword } from '../middleware/auth';
import { generateNextPlayerCode, getSetting, setSetting } from './database';

export function seedLibraryData(db: DatabaseSync): void {
  const alreadySeeded = getSetting(db, 'seeded_library', '');
  const exerciseCount = (db.prepare('SELECT COUNT(*) AS cnt FROM exercises').get() as { cnt: number }).cnt;
  if (alreadySeeded === 'true' && exerciseCount > 0) return;

  if (exerciseCount === 0) {
    const insertEx = db.prepare(
      `INSERT INTO exercises (name, muscle_group, equipment, default_sets, default_reps, default_rest, cues)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const exercises: Array<[string, string, string, string, string, string, string]> = [
      // Chest
      ['Barbell Bench Press', 'Chest', 'Barbell', '4', '6-8', '120s', 'Retract shoulder blades, lower bar to mid-chest with control.'],
      ['Incline Dumbbell Press', 'Chest', 'Dumbbell', '3', '8-12', '90s', '30-degree bench angle, keep elbows at 45 degrees.'],
      ['Cable Chest Fly', 'Chest', 'Cable', '3', '12-15', '60s', 'Slight bend in elbows, squeeze chest at center for 1s.'],
      ['Machine Chest Press', 'Chest', 'Machine', '3', '10-12', '90s', 'Control the negative phase for 2-3 seconds.'],
      ['Weighted Dips (Chest Lean)', 'Chest', 'Bodyweight', '3', '8-12', '90s', 'Lean torso slightly forward, go to parallel.'],
      // Back
      ['Lat Pulldown (Wide Grip)', 'Back', 'Cable', '4', '10-12', '90s', 'Pull elbows down toward hips, avoid swinging torso.'],
      ['Barbell Bent-Over Row', 'Back', 'Barbell', '4', '8-10', '120s', 'Hinge at hips, keep spine neutral, pull to lower ribs.'],
      ['Seated Cable Row', 'Back', 'Cable', '3', '10-12', '90s', 'Pause 1s at full contraction, stretch lats forward.'],
      ['Single-Arm Dumbbell Row', 'Back', 'Dumbbell', '3', '10-12', '75s', 'Drive elbow back toward hip pocket, minimize rotation.'],
      ['Pull-Ups / Assisted Pull-Ups', 'Back', 'Bodyweight', '3', '6-10', '120s', 'Full dead hang at bottom, chin clears bar.'],
      ['Face Pulls', 'Back', 'Cable', '3', '15-20', '60s', 'Pull rope toward forehead with external shoulder rotation.'],
      // Shoulders
      ['Seated Dumbbell Overhead Press', 'Shoulders', 'Dumbbell', '4', '8-10', '90s', 'Brace core, avoid excessive lower back arch.'],
      ['Dumbbell Lateral Raises', 'Shoulders', 'Dumbbell', '4', '12-15', '60s', 'Lead with elbows, stop at shoulder height, control down.'],
      ['Cable Lateral Raises', 'Shoulders', 'Cable', '3', '12-15', '60s', 'Constant tension through full range of motion.'],
      ['Rear Delt Reverse Pec Deck', 'Shoulders', 'Machine', '3', '15-20', '60s', 'Push arms wide rather than squeezing traps together.'],
      ['Barbell Overhead Press', 'Shoulders', 'Barbell', '3', '6-8', '120s', 'Squeeze glutes and abs tight before pressing.'],
      // Legs & Glutes
      ['Barbell Back Squat', 'Legs', 'Barbell', '4', '6-8', '150s', 'Brace breath into belly, knees track over toes, hit depth.'],
      ['Leg Press (45-Degree)', 'Legs', 'Machine', '4', '10-12', '120s', 'Do not lock knees at top, keep lower back glued to pad.'],
      ['Romanian Deadlift (RDL)', 'Legs', 'Barbell', '3', '8-10', '120s', 'Push hips back, bar stays close to legs, feel hamstring stretch.'],
      ['Walking Dumbbell Lunges', 'Legs', 'Dumbbell', '3', '12/leg', '90s', 'Long controlled stride, torso upright.'],
      ['Leg Extension Machine', 'Legs', 'Machine', '3', '12-15', '60s', '1s squeeze at top, 3s controlled lowering.'],
      ['Seated / Lying Leg Curl', 'Legs', 'Machine', '3', '10-12', '75s', 'Keep hips pressed down into the pad.'],
      ['Standing Calf Raises', 'Legs', 'Machine', '4', '12-15', '60s', 'Full 2s stretch at bottom, pause 1s at peak contraction.'],
      ['Barbell Hip Thrust', 'Glutes', 'Barbell', '4', '8-12', '90s', 'Chin tucked, ribs down, full glute lockout at top.'],
      ['Bulgarian Split Squat', 'Glutes', 'Dumbbell', '3', '10/leg', '90s', 'Slight forward lean for glutes, upright for quads.'],
      // Arms
      ['EZ-Bar Bicep Curl', 'Biceps', 'Barbell', '3', '10-12', '60s', 'Keep elbows pinned at sides, zero momentum swing.'],
      ['Incline Dumbbell Curl', 'Biceps', 'Dumbbell', '3', '10-12', '60s', 'Full bicep stretch at bottom on 45-degree incline.'],
      ['Hammer Curls', 'Biceps', 'Dumbbell', '3', '10-12', '60s', 'Neutral grip, controlled tempo.'],
      ['Rope Tricep Pushdown', 'Triceps', 'Cable', '3', '12-15', '60s', 'Spread rope handles at bottom, keep upper arms fixed.'],
      ['Overhead Cable Tricep Extension', 'Triceps', 'Cable', '3', '10-12', '60s', 'Deep stretch behind head, lock out smoothly.'],
      ['Skull Crushers (EZ-Bar)', 'Triceps', 'Barbell', '3', '10-12', '75s', 'Lower bar slightly behind forehead for long-head stretch.'],
      // Core & Cardio
      ['Hanging Leg Raises', 'Core', 'Bodyweight', '3', '12-15', '60s', 'Curl pelvis upward rather than swinging legs.'],
      ['Cable Crunch', 'Core', 'Cable', '3', '12-15', '60s', 'Flex spine downward, keep hips stationary.'],
      ['Forearm Plank', 'Core', 'Bodyweight', '3', '45-60s', '45s', 'Brace glutes and abs hard, straight line head to heels.'],
      ['Incline Treadmill Walk', 'Cardio', 'Cardio', '1', '20-30 min', '-', 'Incline 8-12%, speed 4.5-5.5 km/h, Zone 2 heart rate.'],
      ['Stationary Bike Intervals', 'Cardio', 'Cardio', '1', '15-20 min', '-', '30s hard sprint / 60s easy recovery pace.'],
      ['StairMaster Steady State', 'Cardio', 'Cardio', '1', '15-25 min', '-', 'Moderate pace, avoid leaning heavily on handrails.'],
    ];
    for (const ex of exercises) insertEx.run(...ex);
  }

  const foodCount = (db.prepare('SELECT COUNT(*) AS cnt FROM foods').get() as { cnt: number }).cnt;
  if (foodCount === 0) {
    const insertFood = db.prepare(
      `INSERT INTO foods (name, category, serving_label, calories, protein_g, carbs_g, fats_g, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const foods: Array<[string, string, string, number, number, number, number, string]> = [
      ['Chicken Breast (Grilled/Raw)', 'Protein', '150g cooked', 248, 46, 0, 5.4, 'Lean primary protein source'],
      ['Lean Ground Beef (93/7)', 'Protein', '150g cooked', 270, 39, 0, 11.5, 'Rich in iron, zinc & creatine'],
      ['Salmon Fillet', 'Protein', '150g', 310, 33, 0, 19, 'High in Omega-3 fatty acids'],
      ['Tuna Canned in Water', 'Protein', '1 can (140g drained)', 155, 34, 0, 1.2, 'Convenient zero-cook protein'],
      ['Whole Eggs', 'Protein', '2 large eggs', 144, 12.6, 0.8, 9.6, 'Nutrient-dense breakfast staple'],
      ['Egg Whites', 'Protein', '150g (4-5 whites)', 78, 16.5, 1, 0.2, 'Pure protein low-calorie add-on'],
      ['Whey Protein Isolate', 'Supplements', '1 scoop (30g)', 115, 26, 1.5, 0.5, 'Fast-digesting post-workout'],
      ['Greek Yogurt (0% Fat)', 'Dairy', '200g', 118, 20, 7.5, 0.4, 'High protein snack or breakfast'],
      ['Low-Fat Cottage Cheese', 'Dairy', '150g', 124, 18, 5, 3, 'Slow-digesting casein before bed'],
      ['Turkey Breast Slices', 'Protein', '120g', 135, 28, 1, 1.5, 'Easy quick lunch protein'],
      ['White Basmati Rice (Cooked)', 'Carbs', '200g cooked', 260, 5.4, 56, 0.6, 'Easy-to-digest training fuel'],
      ['Brown Rice (Cooked)', 'Carbs', '200g cooked', 235, 5, 49, 1.8, 'Higher fiber complex carb'],
      ['Rolled Oats (Dry)', 'Carbs', '60g dry', 230, 8, 40, 4.2, 'Sustained morning energy'],
      ['Sweet Potato (Baked)', 'Carbs', '200g', 180, 4, 41, 0.3, 'Potassium & micronutrient rich'],
      ['Whole Wheat Bread', 'Carbs', '2 slices (70g)', 175, 7.5, 31, 2.5, 'Quick sandwich/toast option'],
      ['Pasta (Cooked)', 'Carbs', '200g cooked', 290, 10, 58, 1.8, 'Great pre-heavy-leg-day carb'],
      ['Quinoa (Cooked)', 'Carbs', '180g cooked', 216, 8, 39, 3.5, 'Complete plant-protein carb'],
      ['Banana', 'Fruits', '1 medium (120g)', 105, 1.3, 27, 0.4, 'Ideal pre-workout quick carbs'],
      ['Apple', 'Fruits', '1 medium (180g)', 95, 0.5, 25, 0.3, 'High fiber snack'],
      ['Mixed Berries', 'Fruits', '150g', 75, 1, 17, 0.5, 'Antioxidants, low calorie'],
      ['Dates (Medjool)', 'Fruits', '2 dates (48g)', 133, 0.9, 36, 0.1, 'Quick pre-workout energy'],
      ['Extra Virgin Olive Oil', 'Fats', '1 tbsp (15ml)', 120, 0, 0, 14, 'Healthy monounsaturated fat'],
      ['Avocado', 'Fats', '1/2 medium (75g)', 120, 1.5, 6, 11, 'Potassium + healthy fats'],
      ['Almonds (Raw)', 'Fats', '25g (~20 almonds)', 145, 5.3, 5.4, 12.5, 'Portable snack fat/vitamin E'],
      ['Natural Peanut Butter', 'Fats', '1 tbsp (16g)', 96, 4, 3, 8, 'Easy calorie booster for bulking'],
      ['Walnuts', 'Fats', '25g', 164, 3.8, 3.4, 16.3, 'Plant omega-3 source'],
      ['Steamed Broccoli', 'Vegetables', '150g', 51, 4.2, 10, 0.5, 'High volume micronutrients'],
      ['Mixed Green Salad', 'Vegetables', '150g', 25, 1.8, 4.5, 0.3, 'Volume for fat-loss phases'],
      ['Grilled Zucchini & Peppers', 'Vegetables', '150g', 38, 1.8, 7.5, 0.4, 'Great side with rice & chicken'],
      ['Skim / Low-Fat Milk', 'Dairy', '250ml', 105, 8.5, 12, 2.5, 'Great with oats or whey'],
      ['Cooked Lentils', 'Carbs', '180g cooked', 208, 16, 36, 0.7, 'Plant protein + fiber'],
      ['Creamy Hummus', 'Fats', '60g (2 tbsp)', 140, 4.5, 10, 9, 'Great dip with veggies or wrap'],
    ];
    for (const f of foods) insertFood.run(...f);
  }

  const ctCount = (db.prepare('SELECT COUNT(*) AS cnt FROM course_templates').get() as { cnt: number }).cnt;
  if (ctCount === 0) {
    const insertCourseTemplate = db.prepare(
      `INSERT INTO course_templates (title, goal, level, days_per_week, description, cardio_notes, days_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );

    insertCourseTemplate.run(
      '4-Day Upper / Lower Hypertrophy',
      'Muscle Gain',
      'Intermediate',
      4,
      'Balanced 4-day split hitting every muscle twice per week with optimal recovery.',
      '2 x 20 min Incline Treadmill Walk (Zone 2) on Upper/Rest days; target 8,000+ daily steps.',
      JSON.stringify([
        {
          dayNumber: 1,
          title: 'Day 1: Upper Body A (Strength & Chest Focus)',
          focus: 'Chest, Back, Shoulders, Arms',
          warmup: '5 min row/bike + shoulder band dislocations + 2 light ramp sets',
          exercises: [
            { name: 'Barbell Bench Press', muscleGroup: 'Chest', sets: '4', reps: '6-8', rest: '120s', tempo: '3-1-1', notes: 'Stop 1-2 reps shy of failure' },
            { name: 'Barbell Bent-Over Row', muscleGroup: 'Back', sets: '4', reps: '8-10', rest: '120s', tempo: '2-1-1', notes: 'Squeeze lats at top' },
            { name: 'Incline Dumbbell Press', muscleGroup: 'Chest', sets: '3', reps: '10-12', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Lat Pulldown (Wide Grip)', muscleGroup: 'Back', sets: '3', reps: '10-12', rest: '90s', tempo: '2-1-1', notes: '' },
            { name: 'Dumbbell Lateral Raises', muscleGroup: 'Shoulders', sets: '4', reps: '12-15', rest: '60s', tempo: '2-0-1', notes: '' },
            { name: 'Rope Tricep Pushdown', muscleGroup: 'Triceps', sets: '3', reps: '12-15', rest: '60s', tempo: '2-1-1', notes: '' },
          ],
        },
        {
          dayNumber: 2,
          title: 'Day 2: Lower Body A (Quad Dominant)',
          focus: 'Quads, Hamstrings, Calves, Core',
          warmup: '5 min bike + hip flexor stretch + bodyweight squats',
          exercises: [
            { name: 'Barbell Back Squat', muscleGroup: 'Legs', sets: '4', reps: '6-8', rest: '150s', tempo: '3-1-1', notes: 'Full depth, controlled drive' },
            { name: 'Romanian Deadlift (RDL)', muscleGroup: 'Legs', sets: '3', reps: '8-10', rest: '120s', tempo: '3-1-1', notes: 'Feel deep hamstring stretch' },
            { name: 'Leg Press (45-Degree)', muscleGroup: 'Legs', sets: '3', reps: '10-12', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Seated / Lying Leg Curl', muscleGroup: 'Legs', sets: '3', reps: '12-15', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'Standing Calf Raises', muscleGroup: 'Legs', sets: '4', reps: '12-15', rest: '60s', tempo: '2-2-1', notes: 'Pause at bottom stretch' },
            { name: 'Hanging Leg Raises', muscleGroup: 'Core', sets: '3', reps: '12-15', rest: '60s', tempo: '2-0-1', notes: '' },
          ],
        },
        {
          dayNumber: 3,
          title: 'Day 3: Upper Body B (Back & Shoulder Width)',
          focus: 'Back, Shoulders, Upper Chest, Biceps',
          warmup: '5 min incline walk + scapular pull-ups + light face pulls',
          exercises: [
            { name: 'Pull-Ups / Assisted Pull-Ups', muscleGroup: 'Back', sets: '4', reps: '8-10', rest: '120s', tempo: '2-1-1', notes: '' },
            { name: 'Seated Dumbbell Overhead Press', muscleGroup: 'Shoulders', sets: '4', reps: '8-10', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Seated Cable Row', muscleGroup: 'Back', sets: '3', reps: '10-12', rest: '90s', tempo: '2-1-1', notes: '' },
            { name: 'Cable Chest Fly', muscleGroup: 'Chest', sets: '3', reps: '12-15', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'Face Pulls', muscleGroup: 'Back', sets: '3', reps: '15-20', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'Incline Dumbbell Curl', muscleGroup: 'Biceps', sets: '3', reps: '10-12', rest: '60s', tempo: '2-0-1', notes: '' },
          ],
        },
        {
          dayNumber: 4,
          title: 'Day 4: Lower Body B (Posterior Chain & Glutes)',
          focus: 'Hamstrings, Glutes, Quads, Core',
          warmup: '5 min bike + glute bridges + banded lateral walks',
          exercises: [
            { name: 'Barbell Hip Thrust', muscleGroup: 'Glutes', sets: '4', reps: '8-12', rest: '120s', tempo: '2-1-1', notes: '1s pause at lockout' },
            { name: 'Walking Dumbbell Lunges', muscleGroup: 'Legs', sets: '3', reps: '12/leg', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Leg Extension Machine', muscleGroup: 'Legs', sets: '3', reps: '12-15', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'Seated / Lying Leg Curl', muscleGroup: 'Legs', sets: '4', reps: '10-12', rest: '75s', tempo: '2-1-1', notes: '' },
            { name: 'Standing Calf Raises', muscleGroup: 'Legs', sets: '4', reps: '15', rest: '60s', tempo: '2-2-1', notes: '' },
            { name: 'Cable Crunch', muscleGroup: 'Core', sets: '3', reps: '15', rest: '60s', tempo: '2-1-1', notes: '' },
          ],
        },
      ]),
    );

    insertCourseTemplate.run(
      '3-Day Full Body Fat Loss & Strength',
      'Fat Loss',
      'Beginner',
      3,
      'Ideal for busy clients (3 days/week) focused on preserving lean muscle while burning fat.',
      '25 min Incline Treadmill Walk after each session + 10,000 daily steps.',
      JSON.stringify([
        {
          dayNumber: 1,
          title: 'Day 1: Full Body Foundation A',
          focus: 'Squat Pattern, Horizontal Push & Pull',
          warmup: '6 min brisk walk + mobility flow',
          exercises: [
            { name: 'Leg Press (45-Degree)', muscleGroup: 'Legs', sets: '3', reps: '10-12', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Machine Chest Press', muscleGroup: 'Chest', sets: '3', reps: '10-12', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Lat Pulldown (Wide Grip)', muscleGroup: 'Back', sets: '3', reps: '10-12', rest: '90s', tempo: '2-1-1', notes: '' },
            { name: 'Dumbbell Lateral Raises', muscleGroup: 'Shoulders', sets: '3', reps: '12-15', rest: '60s', tempo: '2-0-1', notes: '' },
            { name: 'Forearm Plank', muscleGroup: 'Core', sets: '3', reps: '45s', rest: '45s', tempo: 'Static', notes: '' },
          ],
        },
        {
          dayNumber: 2,
          title: 'Day 2: Full Body Foundation B',
          focus: 'Hinge Pattern, Vertical Push & Pull',
          warmup: '6 min bike + thoracic rotations',
          exercises: [
            { name: 'Romanian Deadlift (RDL)', muscleGroup: 'Legs', sets: '3', reps: '10', rest: '90s', tempo: '3-0-1', notes: 'Use light barbell or dumbbells' },
            { name: 'Seated Dumbbell Overhead Press', muscleGroup: 'Shoulders', sets: '3', reps: '10-12', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Seated Cable Row', muscleGroup: 'Back', sets: '3', reps: '12', rest: '90s', tempo: '2-1-1', notes: '' },
            { name: 'EZ-Bar Bicep Curl', muscleGroup: 'Biceps', sets: '2', reps: '12-15', rest: '60s', tempo: '2-0-1', notes: '' },
            { name: 'Rope Tricep Pushdown', muscleGroup: 'Triceps', sets: '2', reps: '12-15', rest: '60s', tempo: '2-0-1', notes: '' },
          ],
        },
        {
          dayNumber: 3,
          title: 'Day 3: Full Body Metabolic C',
          focus: 'Unilateral Legs, Upper Hypertrophy, Core',
          warmup: '6 min StairMaster/elliptical + dynamic warmup',
          exercises: [
            { name: 'Bulgarian Split Squat', muscleGroup: 'Glutes', sets: '3', reps: '10/leg', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Incline Dumbbell Press', muscleGroup: 'Chest', sets: '3', reps: '10-12', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Single-Arm Dumbbell Row', muscleGroup: 'Back', sets: '3', reps: '10-12', rest: '75s', tempo: '2-1-1', notes: '' },
            { name: 'Seated / Lying Leg Curl', muscleGroup: 'Legs', sets: '3', reps: '12', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'Cable Crunch', muscleGroup: 'Core', sets: '3', reps: '15', rest: '60s', tempo: '2-1-1', notes: '' },
          ],
        },
      ]),
    );

    insertCourseTemplate.run(
      '5-Day Push / Pull / Legs Aesthetic',
      'Body Recomp',
      'Intermediate',
      5,
      'High-volume aesthetic split for experienced lifters training 5 days per week.',
      '15-20 min post-workout steady cardio 3x/week.',
      JSON.stringify([
        {
          dayNumber: 1,
          title: 'Day 1: Push (Chest, Front/Side Delts, Triceps)',
          focus: 'Pushing Strength & Chest Volume',
          warmup: 'Shoulder external rotations + 2 warmup sets',
          exercises: [
            { name: 'Incline Dumbbell Press', muscleGroup: 'Chest', sets: '4', reps: '8-10', rest: '90s', tempo: '2-1-1', notes: '' },
            { name: 'Machine Chest Press', muscleGroup: 'Chest', sets: '3', reps: '10-12', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Seated Dumbbell Overhead Press', muscleGroup: 'Shoulders', sets: '3', reps: '8-10', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Cable Lateral Raises', muscleGroup: 'Shoulders', sets: '4', reps: '15', rest: '60s', tempo: '2-0-1', notes: '' },
            { name: 'Overhead Cable Tricep Extension', muscleGroup: 'Triceps', sets: '3', reps: '12', rest: '60s', tempo: '2-1-1', notes: '' },
          ],
        },
        {
          dayNumber: 2,
          title: 'Day 2: Pull (Lats, Mid-Back, Rear Delts, Biceps)',
          focus: 'Back Width & Thickness',
          warmup: 'Band pull-aparts + hanging scapular shrugs',
          exercises: [
            { name: 'Lat Pulldown (Wide Grip)', muscleGroup: 'Back', sets: '4', reps: '8-12', rest: '90s', tempo: '2-1-1', notes: '' },
            { name: 'Single-Arm Dumbbell Row', muscleGroup: 'Back', sets: '3', reps: '10-12', rest: '75s', tempo: '2-1-1', notes: '' },
            { name: 'Seated Cable Row', muscleGroup: 'Back', sets: '3', reps: '12', rest: '75s', tempo: '2-1-1', notes: '' },
            { name: 'Rear Delt Reverse Pec Deck', muscleGroup: 'Shoulders', sets: '3', reps: '15', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'EZ-Bar Bicep Curl', muscleGroup: 'Biceps', sets: '3', reps: '10-12', rest: '60s', tempo: '2-0-1', notes: '' },
          ],
        },
        {
          dayNumber: 3,
          title: 'Day 3: Legs (Quads, Hamstrings, Calves)',
          focus: 'Complete Lower Body',
          warmup: '5 min cycling + hip mobility',
          exercises: [
            { name: 'Barbell Back Squat', muscleGroup: 'Legs', sets: '4', reps: '6-8', rest: '150s', tempo: '3-1-1', notes: '' },
            { name: 'Romanian Deadlift (RDL)', muscleGroup: 'Legs', sets: '3', reps: '8-10', rest: '120s', tempo: '3-0-1', notes: '' },
            { name: 'Leg Extension Machine', muscleGroup: 'Legs', sets: '3', reps: '12-15', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'Seated / Lying Leg Curl', muscleGroup: 'Legs', sets: '3', reps: '12', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'Standing Calf Raises', muscleGroup: 'Legs', sets: '4', reps: '15', rest: '60s', tempo: '2-2-1', notes: '' },
          ],
        },
        {
          dayNumber: 4,
          title: 'Day 4: Upper Hypertrophy',
          focus: 'Chest, Back, Shoulders & Arms Pump',
          warmup: '5 min incline walk + arm swings',
          exercises: [
            { name: 'Barbell Bench Press', muscleGroup: 'Chest', sets: '3', reps: '8-10', rest: '120s', tempo: '2-0-1', notes: '' },
            { name: 'Pull-Ups / Assisted Pull-Ups', muscleGroup: 'Back', sets: '3', reps: '8-10', rest: '90s', tempo: '2-1-1', notes: '' },
            { name: 'Cable Chest Fly', muscleGroup: 'Chest', sets: '3', reps: '15', rest: '60s', tempo: '2-1-1', notes: '' },
            { name: 'Dumbbell Lateral Raises', muscleGroup: 'Shoulders', sets: '4', reps: '15', rest: '60s', tempo: '2-0-1', notes: '' },
            { name: 'Hammer Curls', muscleGroup: 'Biceps', sets: '3', reps: '12', rest: '60s', tempo: '2-0-1', notes: '' },
            { name: 'Rope Tricep Pushdown', muscleGroup: 'Triceps', sets: '3', reps: '12-15', rest: '60s', tempo: '2-1-1', notes: '' },
          ],
        },
        {
          dayNumber: 5,
          title: 'Day 5: Glutes, Posterior Chain & Core',
          focus: 'Posterior Strength & Conditioning',
          warmup: '5 min StairMaster + glute activation',
          exercises: [
            { name: 'Barbell Hip Thrust', muscleGroup: 'Glutes', sets: '4', reps: '10', rest: '90s', tempo: '2-1-1', notes: '' },
            { name: 'Walking Dumbbell Lunges', muscleGroup: 'Legs', sets: '3', reps: '12/leg', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Leg Press (45-Degree)', muscleGroup: 'Legs', sets: '3', reps: '12', rest: '90s', tempo: '2-0-1', notes: '' },
            { name: 'Hanging Leg Raises', muscleGroup: 'Core', sets: '3', reps: '15', rest: '60s', tempo: '2-0-1', notes: '' },
            { name: 'Cable Crunch', muscleGroup: 'Core', sets: '3', reps: '15', rest: '60s', tempo: '2-1-1', notes: '' },
          ],
        },
      ]),
    );
  }

  const fpCount = (db.prepare('SELECT COUNT(*) AS cnt FROM food_plan_templates').get() as { cnt: number }).cnt;
  if (fpCount === 0) {
    const insertFp = db.prepare(
      `INSERT INTO food_plan_templates (title, goal, target_calories, target_protein, target_carbs, target_fats, water_liters, supplements, description, meals_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    insertFp.run(
      '2,050 kcal High-Protein Fat Loss Plan',
      'Fat Loss',
      2050,
      180,
      185,
      62,
      3.5,
      'Whey Protein (1 scoop/day), Omega-3 (2g/day), Vitamin D3 (2000 IU), Multivitamin with Breakfast.',
      'High-satiety fat-loss plan prioritizing lean protein, fiber, and steady energy for workouts.',
      JSON.stringify([
        {
          mealNumber: 1,
          name: 'Meal 1: High-Protein Breakfast',
          timeHint: '08:00 AM',
          notes: 'Cook eggs with minimal spray or 1 tsp olive oil.',
          items: [
            { foodName: 'Whole Eggs', quantityLabel: '3 large eggs', calories: 216, protein: 19, carbs: 1, fats: 14 },
            { foodName: 'Egg Whites', quantityLabel: '100g', calories: 52, protein: 11, carbs: 1, fats: 0 },
            { foodName: 'Rolled Oats (Dry)', quantityLabel: '50g dry', calories: 192, protein: 7, carbs: 33, fats: 3.5 },
            { foodName: 'Mixed Berries', quantityLabel: '100g', calories: 50, protein: 0.7, carbs: 11, fats: 0.3 },
          ],
        },
        {
          mealNumber: 2,
          name: 'Meal 2: Balanced Lunch',
          timeHint: '01:00 PM',
          notes: 'Season chicken with lemon, garlic, paprika, and herbs.',
          items: [
            { foodName: 'Chicken Breast (Grilled/Raw)', quantityLabel: '180g cooked', calories: 297, protein: 55, carbs: 0, fats: 6.5 },
            { foodName: 'White Basmati Rice (Cooked)', quantityLabel: '180g cooked', calories: 234, protein: 5, carbs: 50, fats: 0.5 },
            { foodName: 'Steamed Broccoli', quantityLabel: '150g', calories: 51, protein: 4, carbs: 10, fats: 0.5 },
            { foodName: 'Extra Virgin Olive Oil', quantityLabel: '1 tbsp (15ml)', calories: 120, protein: 0, carbs: 0, fats: 14 },
          ],
        },
        {
          mealNumber: 3,
          name: 'Meal 3: Pre-Workout Fuel',
          timeHint: '05:00 PM (60 min pre-training)',
          notes: 'Fast-digesting carbs & protein for training performance.',
          items: [
            { foodName: 'Greek Yogurt (0% Fat)', quantityLabel: '200g', calories: 118, protein: 20, carbs: 7.5, fats: 0.4 },
            { foodName: 'Banana', quantityLabel: '1 medium', calories: 105, protein: 1.3, carbs: 27, fats: 0.4 },
          ],
        },
        {
          mealNumber: 4,
          name: 'Meal 4: Post-Workout / Dinner',
          timeHint: '08:00 PM',
          notes: 'Keep carbs moderate in the evening; fill plate with greens.',
          items: [
            { foodName: 'Lean Ground Beef (93/7)', quantityLabel: '150g cooked', calories: 270, protein: 39, carbs: 0, fats: 11.5 },
            { foodName: 'Sweet Potato (Baked)', quantityLabel: '180g', calories: 162, protein: 3.6, carbs: 37, fats: 0.3 },
            { foodName: 'Mixed Green Salad', quantityLabel: '200g', calories: 33, protein: 2.4, carbs: 6, fats: 0.4 },
            { foodName: 'Almonds (Raw)', quantityLabel: '15g', calories: 87, protein: 3.2, carbs: 3.2, fats: 7.5 },
          ],
        },
      ]),
    );

    insertFp.run(
      '2,900 kcal Clean Lean Muscle Gain',
      'Muscle Gain',
      2900,
      200,
      360,
      72,
      4.0,
      'Creatine Monohydrate 5g daily, Whey Protein Isolate 1 scoop post-workout, Magnesium before sleep.',
      'High-carb, nutrient-dense lean bulk template designed to maximize strength and recovery.',
      JSON.stringify([
        {
          mealNumber: 1,
          name: 'Meal 1: Mass Builder Breakfast',
          timeHint: '08:00 AM',
          notes: 'Cook oats with milk and top with banana & peanut butter.',
          items: [
            { foodName: 'Whole Eggs', quantityLabel: '3 large eggs', calories: 216, protein: 19, carbs: 1, fats: 14 },
            { foodName: 'Rolled Oats (Dry)', quantityLabel: '80g dry', calories: 306, protein: 11, carbs: 53, fats: 5.6 },
            { foodName: 'Skim / Low-Fat Milk', quantityLabel: '250ml', calories: 105, protein: 8.5, carbs: 12, fats: 2.5 },
            { foodName: 'Banana', quantityLabel: '1 medium', calories: 105, protein: 1.3, carbs: 27, fats: 0.4 },
          ],
        },
        {
          mealNumber: 2,
          name: 'Meal 2: Midday Protein & Rice',
          timeHint: '01:00 PM',
          notes: '',
          items: [
            { foodName: 'Chicken Breast (Grilled/Raw)', quantityLabel: '200g cooked', calories: 330, protein: 61, carbs: 0, fats: 7.2 },
            { foodName: 'White Basmati Rice (Cooked)', quantityLabel: '300g cooked', calories: 390, protein: 8, carbs: 84, fats: 1 },
            { foodName: 'Grilled Zucchini & Peppers', quantityLabel: '150g', calories: 38, protein: 1.8, carbs: 7.5, fats: 0.4 },
            { foodName: 'Extra Virgin Olive Oil', quantityLabel: '1 tbsp (15ml)', calories: 120, protein: 0, carbs: 0, fats: 14 },
          ],
        },
        {
          mealNumber: 3,
          name: 'Meal 3: Pre-Workout Energy',
          timeHint: '04:30 PM',
          notes: '',
          items: [
            { foodName: 'Whole Wheat Bread', quantityLabel: '2 slices', calories: 175, protein: 7.5, carbs: 31, fats: 2.5 },
            { foodName: 'Natural Peanut Butter', quantityLabel: '2 tbsp (32g)', calories: 192, protein: 8, carbs: 6, fats: 16 },
            { foodName: 'Dates (Medjool)', quantityLabel: '2 dates', calories: 133, protein: 0.9, carbs: 36, fats: 0.1 },
          ],
        },
        {
          mealNumber: 4,
          name: 'Meal 4: Post-Workout Shake',
          timeHint: '07:15 PM',
          notes: 'Mix whey with water immediately after lifting.',
          items: [
            { foodName: 'Whey Protein Isolate', quantityLabel: '1.5 scoops (45g)', calories: 172, protein: 39, carbs: 2, fats: 0.8 },
            { foodName: 'Banana', quantityLabel: '1 medium', calories: 105, protein: 1.3, carbs: 27, fats: 0.4 },
          ],
        },
        {
          mealNumber: 5,
          name: 'Meal 5: Dinner Recovery',
          timeHint: '09:00 PM',
          notes: '',
          items: [
            { foodName: 'Salmon Fillet', quantityLabel: '150g', calories: 310, protein: 33, carbs: 0, fats: 19 },
            { foodName: 'Sweet Potato (Baked)', quantityLabel: '250g', calories: 225, protein: 5, carbs: 51, fats: 0.4 },
            { foodName: 'Steamed Broccoli', quantityLabel: '150g', calories: 51, protein: 4.2, carbs: 10, fats: 0.5 },
          ],
        },
      ]),
    );

    insertFp.run(
      '1,750 kcal Female Toning & Recomp',
      'Body Recomp',
      1750,
      140,
      165,
      56,
      3.0,
      'Multivitamin, Omega-3 (1-2g/day), optional Whey Protein if hitting protein is difficult.',
      'Sustainable 4-meal structure for body recomposition and steady fat loss without starvation.',
      JSON.stringify([
        {
          mealNumber: 1,
          name: 'Meal 1: Morning Oats & Yogurt Bowl',
          timeHint: '08:30 AM',
          notes: '',
          items: [
            { foodName: 'Greek Yogurt (0% Fat)', quantityLabel: '200g', calories: 118, protein: 20, carbs: 7.5, fats: 0.4 },
            { foodName: 'Rolled Oats (Dry)', quantityLabel: '45g dry', calories: 172, protein: 6, carbs: 30, fats: 3.1 },
            { foodName: 'Mixed Berries', quantityLabel: '100g', calories: 50, protein: 0.7, carbs: 11, fats: 0.3 },
            { foodName: 'Almonds (Raw)', quantityLabel: '15g', calories: 87, protein: 3.2, carbs: 3.2, fats: 7.5 },
          ],
        },
        {
          mealNumber: 2,
          name: 'Meal 2: Chicken & Basmati Bowl',
          timeHint: '01:30 PM',
          notes: '',
          items: [
            { foodName: 'Chicken Breast (Grilled/Raw)', quantityLabel: '150g cooked', calories: 248, protein: 46, carbs: 0, fats: 5.4 },
            { foodName: 'White Basmati Rice (Cooked)', quantityLabel: '160g cooked', calories: 208, protein: 4.3, carbs: 45, fats: 0.5 },
            { foodName: 'Mixed Green Salad', quantityLabel: '150g', calories: 25, protein: 1.8, carbs: 4.5, fats: 0.3 },
            { foodName: 'Avocado', quantityLabel: '1/2 medium', calories: 120, protein: 1.5, carbs: 6, fats: 11 },
          ],
        },
        {
          mealNumber: 3,
          name: 'Meal 3: Afternoon Snack',
          timeHint: '05:00 PM',
          notes: '',
          items: [
            { foodName: 'Apple', quantityLabel: '1 medium', calories: 95, protein: 0.5, carbs: 25, fats: 0.3 },
            { foodName: 'Whey Protein Isolate', quantityLabel: '1 scoop (30g)', calories: 115, protein: 26, carbs: 1.5, fats: 0.5 },
          ],
        },
        {
          mealNumber: 4,
          name: 'Meal 4: Light High-Protein Dinner',
          timeHint: '08:00 PM',
          notes: '',
          items: [
            { foodName: 'Tuna Canned in Water', quantityLabel: '1 can (140g)', calories: 155, protein: 34, carbs: 0, fats: 1.2 },
            { foodName: 'Whole Eggs', quantityLabel: '2 large eggs', calories: 144, protein: 12.6, carbs: 0.8, fats: 9.6 },
            { foodName: 'Sweet Potato (Baked)', quantityLabel: '150g', calories: 135, protein: 3, carbs: 31, fats: 0.2 },
            { foodName: 'Grilled Zucchini & Peppers', quantityLabel: '150g', calories: 38, protein: 1.8, carbs: 7.5, fats: 0.4 },
          ],
        },
      ]),
    );
  }

  setSetting(db, 'seeded_library', 'true');
}

function createDemoPhotoSvg(
  playerName: string,
  pose: string,
  dateLabel: string,
  weightLabel: string,
  accentColor: string,
  silhouetteScale = 1.0,
  gender: 'male' | 'female' | 'other' = 'male',
): string {
  const isSide = pose.toLowerCase().includes('side');
  const isBack = pose.toLowerCase().includes('back');
  const baseShoulder = gender === 'female' ? 62 : 78;
  const baseWaist = gender === 'female' ? 38 : 48;
  const shoulderW = Math.round(baseShoulder * silhouetteScale);
  const waistW = Math.round(baseWaist * (2 - silhouetteScale));

  const bodyPath = isSide
    ? `M -10 26 L 14 26 L 26 56 L 28 170 L 10 175 L 8 92 L 22 185 L 26 330 L 6 330 L -2 210 L -14 330 L -26 330 L -22 185 L -16 92 L -20 56 Z`
    : `M -14 26 L 14 26 L ${shoulderW} 56 L ${shoulderW + 18} 175 L ${shoulderW - 4} 178 L ${Math.round(shoulderW * 0.68)} 90 L ${waistW} 185 L ${Math.round(waistW * 1.1)} 330 L 14 330 L 4 215 L -4 215 L -14 330 L ${-Math.round(waistW * 1.1)} 330 L ${-waistW} 185 L ${-Math.round(shoulderW * 0.68)} 90 L ${-(shoulderW - 4)} 178 L ${-(shoulderW + 18)} 175 L ${-shoulderW} 56 Z`;

  const torsoDetail = isBack
    ? `<path d="M -28 64 L 0 112 L 28 64 M 0 42 L 0 165" fill="none" stroke="${accentColor}" stroke-width="1.5" stroke-opacity="0.45"/>`
    : !isSide
      ? `<path d="M -26 78 Q 0 92 26 78 M -16 116 L 16 116 M -14 142 L 14 142" fill="none" stroke="${accentColor}" stroke-width="1.4" stroke-opacity="0.45"/>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 560" width="420" height="560">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#334155" stroke-width="0.6" opacity="0.45"/>
    </pattern>
  </defs>
  <rect width="420" height="560" fill="url(#bg)"/>
  <rect width="420" height="560" fill="url(#grid)"/>
  <rect x="20" y="20" width="380" height="520" rx="18" fill="none" stroke="${accentColor}" stroke-opacity="0.35" stroke-width="1.5"/>
  <rect x="34" y="34" width="142" height="30" rx="15" fill="${accentColor}" fill-opacity="0.2" stroke="${accentColor}" stroke-width="1"/>
  <text x="105" y="54" text-anchor="middle" fill="${accentColor}" font-family="system-ui, sans-serif" font-size="12.5" font-weight="700">${pose.toUpperCase()} POSE</text>
  <text x="386" y="54" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="13">${dateLabel}</text>
  <!-- Stylized athletic check-in silhouette -->
  <g transform="translate(210, 118)" fill="#475569" stroke="${accentColor}" stroke-width="2" stroke-opacity="0.8">
    <circle cx="0" cy="0" r="24" fill="#334155"/>
    <path d="${bodyPath}" fill="#334155"/>
    ${torsoDetail}
  </g>
  <rect x="34" y="468" width="352" height="56" rx="12" fill="#0f172a" fill-opacity="0.88" stroke="#334155"/>
  <text x="52" y="492" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="15" font-weight="700">${playerName}</text>
  <text x="52" y="512" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="12">Physique Check-In Photo</text>
  <text x="368" y="502" text-anchor="end" fill="${accentColor}" font-family="monospace" font-size="18" font-weight="700">${weightLabel}</text>
</svg>`;
}

function createPortraitAvatarSvg(
  fullName: string,
  accentColor: string,
  gender: 'male' | 'female' | 'other' = 'male',
): string {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase();
  const hairPath =
    gender === 'female'
      ? `<path d="M 106 130 Q 108 66 160 66 Q 212 66 214 130 L 222 182 Q 204 176 196 164 L 194 128 Q 178 106 160 110 Q 142 106 126 128 L 124 164 Q 116 176 98 182 Z" fill="#1e293b"/>`
      : `<path d="M 114 118 Q 116 68 160 68 Q 204 68 206 118 Q 186 96 160 98 Q 134 96 114 118 Z" fill="#1e293b"/>`;
  const shoulderW = gender === 'female' ? 70 : 84;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">
  <defs>
    <linearGradient id="avBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <radialGradient id="avGlow" cx="50%" cy="38%" r="55%">
      <stop offset="0%" stop-color="${accentColor}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${accentColor}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="320" height="320" fill="url(#avBg)"/>
  <rect width="320" height="320" fill="url(#avGlow)"/>
  <circle cx="160" cy="160" r="142" fill="none" stroke="${accentColor}" stroke-opacity="0.35" stroke-width="2.5"/>
  <!-- Stylized portrait silhouette -->
  <path d="M ${160 - shoulderW} 320 C ${160 - shoulderW} 248 ${160 - 38} 226 160 226 C ${160 + 38} 226 ${160 + shoulderW} 248 ${160 + shoulderW} 320 Z" fill="#334155" stroke="${accentColor}" stroke-opacity="0.55" stroke-width="2"/>
  <rect x="142" y="182" width="36" height="46" rx="14" fill="#cbd5e1"/>
  <circle cx="160" cy="138" r="46" fill="#e2e8f0" stroke="${accentColor}" stroke-opacity="0.4" stroke-width="2"/>
  ${hairPath}
  <rect x="196" y="232" width="84" height="34" rx="12" fill="#0f172a" fill-opacity="0.9" stroke="${accentColor}" stroke-width="1.5"/>
  <text x="238" y="254" text-anchor="middle" fill="${accentColor}" font-family="system-ui, sans-serif" font-size="14" font-weight="800">${initials}</text>
</svg>`;
}

function writeSeededAvatar(
  db: DatabaseSync,
  table: 'players' | 'admins',
  id: number,
  fullName: string,
  accent: string,
  gender: 'male' | 'female' | 'other',
): void {
  const avatarsDir = path.join(UPLOADS_DIR, 'avatars');
  fs.mkdirSync(avatarsDir, { recursive: true });
  const fileName = `${table}-${id}-portrait.svg`;
  const fullPath = path.join(avatarsDir, fileName);
  const svg = createPortraitAvatarSvg(fullName, accent, gender);
  fs.writeFileSync(fullPath, svg, 'utf8');
  const relPath = `avatars/${fileName}`;
  db.prepare(`UPDATE ${table} SET avatar_filename = ?, avatar_mime = 'image/svg+xml' WHERE id = ?`).run(relPath, id);
}

export function ensureDefaultAdmin(db: DatabaseSync): number {
  const existing = db
    .prepare("SELECT id FROM admins ORDER BY CASE WHEN role = 'owner' THEN 0 ELSE 1 END, id ASC LIMIT 1")
    .get() as { id: number } | undefined;
  if (existing) return existing.id;

  const ownerId = Number(
    db
      .prepare(
        `INSERT INTO admins (full_name, username, email, password_hash, role, specialty, is_active)
         VALUES (?, ?, ?, ?, 'owner', ?, 1)`,
      )
      .run('Karwan Azad', 'admin', 'admin@zrnggym.local', hashPassword('admin123'), 'Gym Owner & Head Coach')
      .lastInsertRowid,
  );
  writeSeededAvatar(db, 'admins', ownerId, 'Karwan Azad', '#14b8a6', 'male');
  return ownerId;
}

export function seedDemoData(db: DatabaseSync, forceReset = false): void {
  seedLibraryData(db);

  if (forceReset) {
    db.exec(`
      DELETE FROM sessions;
      DELETE FROM player_photos;
      DELETE FROM player_answers;
      DELETE FROM player_checkins;
      DELETE FROM player_notes;
      DELETE FROM player_courses;
      DELETE FROM player_food_plans;
      DELETE FROM players;
      DELETE FROM admins;
    `);
    const playersUploadDir = path.join(UPLOADS_DIR, 'players');
    if (fs.existsSync(playersUploadDir)) {
      fs.rmSync(playersUploadDir, { recursive: true, force: true });
    }
    fs.mkdirSync(playersUploadDir, { recursive: true });
    const avatarsUploadDir = path.join(UPLOADS_DIR, 'avatars');
    if (fs.existsSync(avatarsUploadDir)) {
      fs.rmSync(avatarsUploadDir, { recursive: true, force: true });
    }
    fs.mkdirSync(avatarsUploadDir, { recursive: true });
    setSetting(db, 'seeded_demo', '');
    setSetting(db, 'seeded_kurdish_7', '');
  }

  const adminCount = (db.prepare('SELECT COUNT(*) AS cnt FROM admins').get() as { cnt: number }).cnt;
  const playerCount = (db.prepare('SELECT COUNT(*) AS cnt FROM players').get() as { cnt: number }).cnt;
  if (!forceReset && adminCount > 0) {
    if (getSetting(db, 'seeded_kurdish_7', '') !== 'true') {
      seedKurdishSamplePlayers(db);
    }
    return;
  }

  // Create Owner (admin / admin123) & Coach Admin accounts for demo
  const insertAdmin = db.prepare(
    `INSERT INTO admins (full_name, username, email, password_hash, role, specialty, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
  );
  const ownerId = Number(
    insertAdmin.run(
      'Karwan Azad',
      'admin',
      'admin@zrnggym.local',
      hashPassword('admin123'),
      'owner',
      'Head Strength & Transformation Coach',
    ).lastInsertRowid,
  );
  const coachId = Number(
    insertAdmin.run(
      'Sara Nouri',
      'coach',
      'sara@zrnggym.local',
      hashPassword('coach2026'),
      'admin',
      'Sports Nutritionist & Fat Loss Coach',
    ).lastInsertRowid,
  );
  writeSeededAvatar(db, 'admins', ownerId, 'Karwan Azad', '#14b8a6', 'male');
  writeSeededAvatar(db, 'admins', coachId, 'Sara Nouri', '#ec4899', 'female');

  if (!forceReset && playerCount > 0) {
    assignOrphanSeededRecords(db, ownerId);
    if (getSetting(db, 'seeded_kurdish_7', '') !== 'true') {
      seedKurdishSamplePlayers(db, ownerId);
    }
    setSetting(db, 'seeded_demo', 'true');
    return;
  }

  // Pull templates for assignment
  const upperLower = db.prepare('SELECT * FROM course_templates ORDER BY id ASC LIMIT 1').get() as
    | { id: number; title: string; goal: string; level: string; days_per_week: number; cardio_notes: string; days_json: string }
    | undefined;
  const fullBody = db.prepare('SELECT * FROM course_templates ORDER BY id ASC LIMIT 1 OFFSET 1').get() as
    | { id: number; title: string; goal: string; level: string; days_per_week: number; cardio_notes: string; days_json: string }
    | undefined;

  const cutFood = db.prepare('SELECT * FROM food_plan_templates ORDER BY id ASC LIMIT 1').get() as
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
  const bulkFood = db.prepare('SELECT * FROM food_plan_templates ORDER BY id ASC LIMIT 1 OFFSET 1').get() as
    | typeof cutFood
    | undefined;
  const femaleFood = db.prepare('SELECT * FROM food_plan_templates ORDER BY id ASC LIMIT 1 OFFSET 2').get() as
    | typeof cutFood
    | undefined;

  const insertPlayer = db.prepare(
    `INSERT INTO players (
      player_code, full_name, gender, age, phone, social_platform, social_handle,
      height_cm, start_weight_kg, current_weight_kg, target_weight_kg, body_fat_pct,
      goal, activity_level, training_location, status, medical_alert, coach_summary,
      assigned_admin_id, created_by_admin_id, joined_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  // Player 1: Active Fat Loss with complete 25 answers, photos, check-ins, course, food plan
  const p1Id = Number(
    insertPlayer.run(
      'ZG-0001',
      'Arman Darwish',
      'male',
      28,
      '+964 750 412 8890',
      'Instagram',
      '@arman.d98',
      178,
      94.5,
      87.2,
      80.0,
      19.5,
      'Fat Loss',
      'Moderate',
      'Commercial Gym',
      'Active',
      'Mild right knee sensitivity on deep squats: keep squat depth controlled & substitute leg press if needed.',
      'Software engineer training 4 evenings/week. Very consistent with WhatsApp Sunday check-ins. Down 7.3kg in 8 weeks.',
      ownerId,
      ownerId,
      '2026-10-15',
    ).lastInsertRowid,
  );

  // Player 2: Lean Muscle Gain
  const p2Id = Number(
    insertPlayer.run(
      'ZG-0002',
      'Zana Kareem',
      'male',
      22,
      '+964 770 831 2045',
      'WhatsApp',
      '+964 770 831 2045',
      182,
      69.0,
      73.8,
      80.0,
      12.5,
      'Muscle Gain',
      'Very Active',
      'Commercial Gym',
      'Active',
      'Lactose intolerant: use whey isolate or non-dairy protein sources only.',
      'University student, fast metabolism, struggles to eat enough calories. Needs easy liquid calories & high-carb meals.',
      ownerId,
      ownerId,
      '2026-11-01',
    ).lastInsertRowid,
  );

  // Player 3: Female Body Recomp
  const p3Id = Number(
    insertPlayer.run(
      'ZG-0003',
      'Lanya Barzani',
      'female',
      31,
      '+964 750 993 1140',
      'Instagram',
      '@lanya_b_style',
      165,
      68.0,
      64.5,
      60.0,
      25.0,
      'Body Recomp',
      'Light',
      'Commercial Gym',
      'Active',
      '',
      'Works in banking, trains 3-4 mornings/week before work. Prefers 4 structured meals with zero seafood.',
      coachId,
      coachId,
      '2026-11-12',
    ).lastInsertRowid,
  );

  // Player 4: New Social Media Intake Pending Plan
  const p4Id = Number(
    insertPlayer.run(
      'ZG-0004',
      'Rawa Hassan',
      'male',
      35,
      '+964 751 224 7701',
      'Telegram',
      '@rawa_h89',
      175,
      103.0,
      103.0,
      86.0,
      29.0,
      'Fat Loss',
      'Sedentary',
      'Home Gym',
      'Intake Pending',
      'Mild hypertension (controlled with medication): avoid extreme Valsalva breath holding.',
      'Just sent 25 answers and photos via Telegram. Needs starter 3-day home dumbbell plan & 2,100 kcal food plan.',
      coachId,
      ownerId,
      '2026-12-11',
    ).lastInsertRowid,
  );

  writeSeededAvatar(db, 'players', p1Id, 'Arman Darwish', '#10b981', 'male');
  writeSeededAvatar(db, 'players', p2Id, 'Zana Kareem', '#0ea5e9', 'male');
  writeSeededAvatar(db, 'players', p3Id, 'Lanya Barzani', '#ec4899', 'female');
  writeSeededAvatar(db, 'players', p4Id, 'Rawa Hassan', '#6366f1', 'male');

  // Populate 25 answers for Player 1 & Player 4
  const p1Answers: Array<[number, string, number]> = [
    [1, 'Lose belly fat down to 80kg in 4 months while keeping arm and chest muscle.', 0],
    [2, 'Software developer, sitting 8-9 hours daily. Walk about 4,500 steps on workdays.', 0],
    [3, '6.5 hours average, sometimes sleep around 1 AM.', 0],
    [4, 'Moderate stress (6/10) from work deadlines, afternoon slump around 3 PM.', 0],
    [5, 'Trained off-and-on 2 years ago for 8 months, know basic machines and dumbbells.', 0],
    [6, 'Old football sprain in right knee; feels tight on very deep squats.', 1],
    [7, 'None diagnosed.', 0],
    [8, 'No medications.', 0],
    [9, 'No chest pain or dizziness.', 0],
    [10, 'Very deep barbell squats and jumping lunges bother right knee.', 1],
    [11, '4 days per week reliably.', 0],
    [12, '60-70 minutes around 6:30 PM after work.', 0],
    [13, 'Full commercial gym near home with squat racks, cables, dumbbells, machines.', 0],
    [14, 'Upper chest, shoulders, and lowering waist size.', 0],
    [15, 'Currently zero cardio; willing to do 20 mins incline treadmill after lifting.', 0],
    [16, 'Skip breakfast, heavy rice+kebab lunch at 2 PM, tea & biscuits at 6 PM, late dinner 10 PM.', 0],
    [17, 'No allergies; do not eat pork.', 0],
    [18, 'Grilled chicken, basmati rice, eggs, Greek yogurt, avocado, apples, oats.', 0],
    [19, 'Drink ~1.5L water, 3 coffees with milk, fast food 2-3 times per week.', 0],
    [20, 'I meal prep lunch/dinner myself; prefer 4 meals per day.', 0],
    [21, 'Have whey protein at home, open to creatine and omega-3.', 0],
    [22, 'Moderate budget: everyday chicken, eggs, rice, oats, seasonal veggies.', 0],
    [23, 'Late-night sweet cravings and eating out with friends on weekends.', 0],
    [24, 'Brother wedding in March 2027: want to look sharp in suit.', 0],
    [25, '9/10 committed! Best contact is Instagram DM or WhatsApp on Sundays.', 0],
  ];

  const insertAns = db.prepare(
    `INSERT INTO player_answers (player_id, question_number, answer, is_flagged, updated_by_admin_id)
     VALUES (?, ?, ?, ?, ?)`,
  );
  for (const [qNum, ans, flagged] of p1Answers) {
    insertAns.run(p1Id, qNum, ans, flagged, ownerId);
  }

  const p2Sample: Array<[number, string, number]> = [
    [1, 'Gain clean lean muscle from 69kg up to 80kg over 6-8 months.', 0],
    [2, 'University student, walking across campus ~9,000 steps daily.', 0],
    [6, 'No joint pain or past surgeries.', 0],
    [11, '5 days per week.', 0],
    [13, 'Full university commercial gym.', 0],
    [17, 'Lactose intolerant: regular milk and whey concentrate upset my stomach.', 1],
    [18, 'Chicken, beef, rice, pasta, peanut butter, bananas, dates, oats.', 0],
    [25, '10/10 ready to follow every meal.', 0],
  ];
  for (const [qNum, ans, flagged] of p2Sample) {
    insertAns.run(p2Id, qNum, ans, flagged, ownerId);
  }

  const p4Sample: Array<[number, string, number]> = [
    [1, 'Drop 15-17kg safely, fix posture and build energy for my kids.', 0],
    [2, 'Bank manager, sedentary desk work 9 hours/day.', 0],
    [6, 'Occasional lower back stiffness after long driving.', 1],
    [7, 'Mild high blood pressure, monitored by doctor.', 1],
    [8, 'Taking low-dose blood pressure tablet every morning.', 1],
    [11, '3 days per week at home.', 0],
    [13, 'Home adjustable dumbbells (up to 22kg each) + bench + resistance bands.', 0],
    [17, 'No allergies; avoid fried foods.', 0],
    [25, '8/10 committed, prefer Telegram check-ins.', 0],
  ];
  for (const [qNum, ans, flagged] of p4Sample) {
    insertAns.run(p4Id, qNum, ans, flagged, coachId);
  }

  // Check-ins for Weight Trend chart on Player 1
  const insertCheckin = db.prepare(
    `INSERT INTO player_checkins (player_id, checkin_date, weight_kg, body_fat_pct, waist_cm, chest_cm, arms_cm, adherence_score, notes, recorded_by_admin_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  insertCheckin.run(p1Id, '2026-10-15', 94.5, 24.0, 99, 106, 36.5, 8, 'Baseline starting measurements from IG intake.', ownerId);
  insertCheckin.run(p1Id, '2026-11-01', 92.1, 22.8, 96, 106, 36.6, 9, 'Great first 2 weeks; water weight dropped nicely.', ownerId);
  insertCheckin.run(p1Id, '2026-11-15', 90.4, 21.6, 94, 105.5, 36.8, 8, 'Energy up, bench press strength improving.', ownerId);
  insertCheckin.run(p1Id, '2026-12-01', 88.6, 20.4, 91.5, 105.5, 37.0, 9, 'Belt down 2 notches. Zero knee discomfort.', ownerId);
  insertCheckin.run(p1Id, '2026-12-12', 87.2, 19.5, 89.5, 105.5, 37.1, 9, 'Super lean waist progress! Ready to push 8k daily steps.', ownerId);

  insertCheckin.run(p2Id, '2026-11-01', 69.0, 11.8, 76, 94, 33.0, 8, 'Start of clean bulk.', ownerId);
  insertCheckin.run(p2Id, '2026-11-22', 71.4, 12.1, 77, 96, 33.8, 9, 'Gaining ~0.6kg/week smoothly.', ownerId);
  insertCheckin.run(p2Id, '2026-12-10', 73.8, 12.5, 78, 98.5, 34.6, 9, 'Upper chest visibly fuller.', ownerId);

  insertCheckin.run(p3Id, '2026-11-12', 68.0, 27.0, 79, 91, 28.5, 8, 'Initial assessment.', coachId);
  insertCheckin.run(p3Id, '2026-12-08', 64.5, 25.0, 74, 90, 28.5, 9, 'Lost 5cm from waist in 4 weeks!', coachId);

  // Notes for players
  const insertNote = db.prepare(
    `INSERT INTO player_notes (player_id, category, title, content, is_pinned, author_admin_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  insertNote.run(
    p1Id,
    'Injury / Health',
    'Knee Modification Protocol',
    'Keep Leg Press feet slightly higher on platform and avoid bottoming out barbell squats past parallel until quad tendon feels 100%.',
    1,
    ownerId,
  );
  insertNote.run(
    p1Id,
    'Check-in',
    'Week 8 Check-In Review',
    'Arman sent front & side photos via Instagram DM. Waist dropped 9.5cm since Oct 15 while keeping arms at 37.1cm. Keep calories at 2,050 kcal for 2 more weeks.',
    0,
    ownerId,
  );
  insertNote.run(
    p2Id,
    'Nutrition',
    'Dairy-Free Adjustment',
    'Replaced whey concentrate with Whey Isolate + almond/oat milk for morning oats. Digestion issues completely resolved.',
    1,
    coachId,
  );
  insertNote.run(
    p4Id,
    'General',
    'New Intake Received via Telegram',
    'Received 25 questions + 2 starting body photos on Dec 11. Need to build gentle 3-day home dumbbell program avoiding breath holding due to blood pressure.',
    1,
    coachId,
  );

  // Assign Courses & Food Plans
  if (upperLower) {
    db.prepare(
      `INSERT INTO player_courses (player_id, title, goal, level, days_per_week, start_date, duration_weeks, cardio_notes, coach_notes, days_json, is_active, source_template_id, created_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(
      p1Id,
      'Arman · Phase 2 Upper/Lower Fat Loss & Recomp',
      'Fat Loss',
      'Intermediate',
      upperLower.days_per_week,
      '2026-11-15',
      8,
      upperLower.cardio_notes,
      'Control squat depth for right knee comfort. Aim to add 1 rep or 2.5kg every two weeks on upper compound lifts.',
      upperLower.days_json,
      upperLower.id,
      ownerId,
    );

    db.prepare(
      `INSERT INTO player_courses (player_id, title, goal, level, days_per_week, start_date, duration_weeks, cardio_notes, coach_notes, days_json, is_active, source_template_id, created_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(
      p2Id,
      'Zana · Lean Hypertrophy 4-Day Split',
      'Muscle Gain',
      'Intermediate',
      upperLower.days_per_week,
      '2026-11-01',
      10,
      'Keep cardio minimal (2x15 min incline walk) so calories stay toward muscle growth.',
      'Push progressive overload on bench, rows, and RDL. Track weights in notes.',
      upperLower.days_json,
      upperLower.id,
      ownerId,
    );
  }

  if (fullBody) {
    db.prepare(
      `INSERT INTO player_courses (player_id, title, goal, level, days_per_week, start_date, duration_weeks, cardio_notes, coach_notes, days_json, is_active, source_template_id, created_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(
      p3Id,
      'Lanya · 3-Day Toning & Core Strength',
      'Body Recomp',
      'Beginner',
      fullBody.days_per_week,
      '2026-11-12',
      8,
      fullBody.cardio_notes,
      'Morning fasted or light banana pre-workout; focus on glute activation & posture.',
      fullBody.days_json,
      fullBody.id,
      coachId,
    );
  }

  if (cutFood) {
    db.prepare(
      `INSERT INTO player_food_plans (player_id, title, goal, start_date, target_calories, target_protein, target_carbs, target_fats, water_liters, supplements, coach_notes, meals_json, is_active, source_template_id, created_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(
      p1Id,
      'Arman · 2,050 kcal Fat Loss Protocol',
      'Fat Loss',
      '2026-11-15',
      cutFood.target_calories,
      cutFood.target_protein,
      cutFood.target_carbs,
      cutFood.target_fats,
      3.5,
      cutFood.supplements,
      '1 flexible meal allowed on Friday dinner if daytime protein is hit.',
      cutFood.meals_json,
      cutFood.id,
      ownerId,
    );
  }

  if (bulkFood) {
    db.prepare(
      `INSERT INTO player_food_plans (player_id, title, goal, start_date, target_calories, target_protein, target_carbs, target_fats, water_liters, supplements, coach_notes, meals_json, is_active, source_template_id, created_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(
      p2Id,
      'Zana · 2,900 kcal Dairy-Free Bulk',
      'Muscle Gain',
      '2026-11-01',
      bulkFood.target_calories,
      bulkFood.target_protein,
      bulkFood.target_carbs,
      bulkFood.target_fats,
      4.0,
      'Creatine 5g/day, Whey Protein Isolate (lactose-free) post-workout.',
      'Use lactose-free milk or water with oats.',
      bulkFood.meals_json,
      bulkFood.id,
      ownerId,
    );
  }

  if (femaleFood) {
    db.prepare(
      `INSERT INTO player_food_plans (player_id, title, goal, start_date, target_calories, target_protein, target_carbs, target_fats, water_liters, supplements, coach_notes, meals_json, is_active, source_template_id, created_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(
      p3Id,
      'Lanya · 1,750 kcal Body Recomp Plan',
      'Body Recomp',
      '2026-11-12',
      femaleFood.target_calories,
      femaleFood.target_protein,
      femaleFood.target_carbs,
      femaleFood.target_fats,
      3.0,
      femaleFood.supplements,
      'Swap tuna in Meal 4 for 140g grilled chicken breast since you prefer no seafood.',
      femaleFood.meals_json,
      femaleFood.id,
      coachId,
    );
  }

  // Generate clean SVG body check-in images on disk for Player 1 & Player 4 so Gallery & Before/After work immediately
  const insertPhoto = db.prepare(
    `INSERT INTO player_photos (player_id, filename, original_name, mime_type, size_bytes, pose, taken_date, weight_kg, notes, uploaded_by_admin_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const demoPhotos: Array<{
    playerId: number;
    playerName: string;
    file: string;
    pose: string;
    date: string;
    weight: string;
    weightNum: number;
    color: string;
    scale: number;
    note: string;
    adminId: number;
  }> = [
      {
        playerId: p1Id,
        playerName: 'Arman Darwish',
        file: 'week1-front.svg',
        pose: 'Front',
        date: '2026-10-15',
        weight: '94.5 kg',
        weightNum: 94.5,
        color: '#f59e0b',
        scale: 0.92,
        note: 'Day 1 baseline photo sent on Instagram DM.',
        adminId: ownerId,
      },
      {
        playerId: p1Id,
        playerName: 'Arman Darwish',
        file: 'week8-front.svg',
        pose: 'Front',
        date: '2026-12-12',
        weight: '87.2 kg',
        weightNum: 87.2,
        color: '#10b981',
        scale: 1.06,
        note: 'Week 8 check-in: visible waist tightening and shoulder definition!',
        adminId: ownerId,
      },
      {
        playerId: p1Id,
        playerName: 'Arman Darwish',
        file: 'week8-side.svg',
        pose: 'Right Side',
        date: '2026-12-12',
        weight: '87.2 kg',
        weightNum: 87.2,
        color: '#0ea5e9',
        scale: 1.04,
        note: 'Side posture improvement and flatter midsection.',
        adminId: ownerId,
      },
      {
        playerId: p4Id,
        playerName: 'Rawa Hassan',
        file: 'intake-front.svg',
        pose: 'Front',
        date: '2026-12-11',
        weight: '103.0 kg',
        weightNum: 103.0,
        color: '#6366f1',
        scale: 0.88,
        note: 'Initial Telegram body check-in photo.',
        adminId: coachId,
      },
    ];

  for (const dp of demoPhotos) {
    const dir = path.join(UPLOADS_DIR, 'players', String(dp.playerId));
    fs.mkdirSync(dir, { recursive: true });
    const fullPath = path.join(dir, dp.file);
    const svg = createDemoPhotoSvg(dp.playerName, dp.pose, dp.date, dp.weight, dp.color, dp.scale);
    fs.writeFileSync(fullPath, svg, 'utf8');
    const relPath = `players/${dp.playerId}/${dp.file}`;
    insertPhoto.run(
      dp.playerId,
      relPath,
      dp.file,
      'image/svg+xml',
      Buffer.byteLength(svg, 'utf8'),
      dp.pose,
      dp.date,
      dp.weightNum,
      dp.note,
      dp.adminId,
    );
  }

  seedKurdishSamplePlayers(db, ownerId);
  setSetting(db, 'seeded_demo', 'true');
}

export function seedKurdishSamplePlayers(db: DatabaseSync, actorAdminId?: number): number {
  seedLibraryData(db);

  const fallbackAdmin = db
    .prepare("SELECT id FROM admins ORDER BY CASE WHEN role = 'owner' THEN 0 ELSE 1 END, id ASC LIMIT 1")
    .get() as { id: number } | undefined;
  const adminId = actorAdminId ?? fallbackAdmin?.id ?? null;

  const upperLower = db.prepare('SELECT * FROM course_templates ORDER BY id ASC LIMIT 1').get() as
    | { id: number; title: string; goal: string; level: string; days_per_week: number; cardio_notes: string; days_json: string }
    | undefined;
  const fullBody = db.prepare('SELECT * FROM course_templates ORDER BY id ASC LIMIT 1 OFFSET 1').get() as
    | { id: number; title: string; goal: string; level: string; days_per_week: number; cardio_notes: string; days_json: string }
    | undefined;
  const pplCourse = db.prepare('SELECT * FROM course_templates ORDER BY id ASC LIMIT 1 OFFSET 2').get() as
    | { id: number; title: string; goal: string; level: string; days_per_week: number; cardio_notes: string; days_json: string }
    | undefined;

  const cutFood = db.prepare('SELECT * FROM food_plan_templates ORDER BY id ASC LIMIT 1').get() as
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
  const bulkFood = db.prepare('SELECT * FROM food_plan_templates ORDER BY id ASC LIMIT 1 OFFSET 1').get() as
    | typeof cutFood
    | undefined;
  const femaleFood = db.prepare('SELECT * FROM food_plan_templates ORDER BY id ASC LIMIT 1 OFFSET 2').get() as
    | typeof cutFood
    | undefined;

  const insertPlayer = db.prepare(
    `INSERT INTO players (
      player_code, full_name, gender, age, phone, social_platform, social_handle,
      height_cm, start_weight_kg, current_weight_kg, target_weight_kg, body_fat_pct,
      goal, activity_level, training_location, status, medical_alert, coach_summary,
      assigned_admin_id, created_by_admin_id, joined_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertAns = db.prepare(
    `INSERT OR IGNORE INTO player_answers (player_id, question_number, answer, is_flagged, updated_by_admin_id)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const insertCheckin = db.prepare(
    `INSERT INTO player_checkins (player_id, checkin_date, weight_kg, body_fat_pct, waist_cm, chest_cm, arms_cm, adherence_score, notes, recorded_by_admin_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertNote = db.prepare(
    `INSERT INTO player_notes (player_id, category, title, content, is_pinned, author_admin_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertPhoto = db.prepare(
    `INSERT INTO player_photos (player_id, filename, original_name, mime_type, size_bytes, pose, taken_date, weight_kg, notes, uploaded_by_admin_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  interface KurdishSeedDef {
    code: string;
    name: string;
    gender: 'male' | 'female';
    age: number;
    phone: string;
    platform: string;
    handle: string;
    height: number;
    startW: number;
    currentW: number;
    targetW: number;
    bf: number;
    goal: string;
    activity: string;
    location: string;
    status: string;
    alert: string;
    summary: string;
    joined: string;
    courseTpl: typeof upperLower;
    foodTpl: typeof cutFood;
    accent: string;
    answers: Array<[number, string, number]>;
    checkins: Array<[string, number, number, number, number, string]>;
    note: { category: string; title: string; content: string; pinned: number };
    photos: Array<{ file: string; pose: string; date: string; weight: number; scale: number; note: string }>;
  }

  const kurdishPlayers: KurdishSeedDef[] = [
    {
      code: 'ZG-0005',
      name: 'Hemin Hawrami',
      gender: 'male',
      age: 26,
      phone: '+964 770 314 5521',
      platform: 'Instagram',
      handle: '@hemin_hawrami',
      height: 179,
      startW: 86.5,
      currentW: 81.4,
      targetW: 78.0,
      bf: 17.5,
      goal: 'Fat Loss',
      activity: 'Moderate',
      location: 'Commercial Gym',
      status: 'Active',
      alert: 'Mild left shoulder clicking on wide-grip upright rows: stick to neutral dumbbell lateral raises.',
      summary: 'Graphic designer from Sulaymaniyah. Trains 4 days/week after work and follows meal prep consistently.',
      joined: '2026-10-20',
      courseTpl: upperLower,
      foodTpl: cutFood,
      accent: '#10b981',
      answers: [
        [1, 'Cut belly fat and reach 78kg with visible abs in 3 months.', 0],
        [2, 'Graphic designer, sitting 8 hours; walk 6,500 steps in the evening.', 0],
        [3, '7 hours nightly, good sleep quality.', 0],
        [6, 'Left shoulder clicks lightly when lifting arms wide overhead.', 1],
        [11, '4 days per week reliably.', 0],
        [13, 'Full commercial gym in Sulaymaniyah.', 0],
        [17, 'No allergies; avoid fried restaurant foods.', 0],
        [18, 'Chicken breast, basmati rice, grilled veggies, eggs, yogurt.', 0],
        [21, 'Whey isolate and creatine 5g daily.', 0],
        [25, '9/10 committed, DM me on Instagram anytime.', 0],
      ],
      checkins: [
        ['2026-10-20', 86.5, 20.5, 92, 35.5, 'Starting intake measurements.'],
        ['2026-11-15', 83.8, 19.0, 89, 35.8, 'Great fat loss pace, strength holding steady.'],
        ['2026-12-10', 81.4, 17.5, 86, 36.0, 'Upper chest and shoulders looking sharper.'],
      ],
      note: {
        category: 'Training',
        title: 'Shoulder-Friendly Push Adjustments',
        content: 'Swapped flat barbell bench for 30-degree incline dumbbell press with neutral wrist position. Zero shoulder clicking.',
        pinned: 1,
      },
      photos: [
        { file: 'front-w1.svg', pose: 'Front', date: '2026-10-20', weight: 86.5, scale: 0.94, note: 'Day 1 baseline photo from IG.' },
        { file: 'front-w7.svg', pose: 'Front', date: '2026-12-10', weight: 81.4, scale: 1.05, note: 'Week 7 waist drop & shoulder separation.' },
        { file: 'back-w7.svg', pose: 'Back', date: '2026-12-10', weight: 81.4, scale: 1.05, note: 'Back width progress.' },
      ],
    },
    {
      code: 'ZG-0006',
      name: 'Rojin Soran',
      gender: 'female',
      age: 24,
      phone: '+964 750 882 1943',
      platform: 'Instagram',
      handle: '@rojin.soran',
      height: 164,
      startW: 63.0,
      currentW: 60.5,
      targetW: 58.0,
      bf: 23.0,
      goal: 'Body Recomp',
      activity: 'Moderate',
      location: 'Commercial Gym',
      status: 'Active',
      alert: '',
      summary: 'Architect from Erbil. Focused on glute strength, waist toning, and higher daily protein.',
      joined: '2026-11-03',
      courseTpl: fullBody,
      foodTpl: femaleFood,
      accent: '#ec4899',
      answers: [
        [1, 'Tone legs & glutes while dropping 5kg body fat cleanly.', 0],
        [2, 'Architect, mix of office CAD work and site visits.', 0],
        [6, 'No injuries or joint pain.', 0],
        [11, '3-4 days per week.', 0],
        [14, 'Glutes, core, and posture.', 0],
        [17, 'No food allergies; prefer minimal dairy at dinner.', 0],
        [18, 'Chicken, oats, berries, eggs, salad, sweet potato.', 0],
        [25, '10/10 motivated!', 0],
      ],
      checkins: [
        ['2026-11-03', 63.0, 25.2, 74, 27.5, 'Baseline check-in.'],
        ['2026-12-08', 60.5, 23.0, 70.5, 27.8, 'Lost 3.5cm off waist, hip thrust up to 80kg.'],
      ],
      note: {
        category: 'Check-in',
        title: 'Consistent Morning Training',
        content: 'Rojin prefers 7:30 AM workouts before office hours. Added 1 banana pre-workout for better energy.',
        pinned: 1,
      },
      photos: [
        { file: 'front.svg', pose: 'Front', date: '2026-12-08', weight: 60.5, scale: 1.04, note: 'Week 5 morning check-in.' },
        { file: 'side.svg', pose: 'Right Side', date: '2026-12-08', weight: 60.5, scale: 1.04, note: 'Posture & core profile.' },
      ],
    },
    {
      code: 'ZG-0007',
      name: 'Barez Slemani',
      gender: 'male',
      age: 30,
      phone: '+964 770 518 3340',
      platform: 'WhatsApp',
      handle: '+964 770 518 3340',
      height: 184,
      startW: 74.0,
      currentW: 77.2,
      targetW: 83.0,
      bf: 13.0,
      goal: 'Muscle Gain',
      activity: 'Very Active',
      location: 'Commercial Gym',
      status: 'Active',
      alert: 'Mild peanut allergy: keep peanut butter out of meal plans; use olive oil or almonds instead.',
      summary: 'Tall athletic frame aiming for clean lean mass up to 83kg on 5-day Push/Pull/Legs.',
      joined: '2026-10-28',
      courseTpl: pplCourse || upperLower,
      foodTpl: bulkFood,
      accent: '#0ea5e9',
      answers: [
        [1, 'Build 8-9kg lean muscle mass over 6 months without excessive belly fat.', 0],
        [2, 'Civil engineer on active construction sites, ~11,000 steps/day.', 0],
        [6, 'Healthy joints, no surgeries.', 0],
        [11, '5 days/week.', 0],
        [17, 'Allergic to peanuts!', 1],
        [18, 'Beef, chicken, basmati rice, dates, salmon, potatoes.', 0],
        [25, '9/10 consistent; send updates on WhatsApp every Friday.', 0],
      ],
      checkins: [
        ['2026-10-28', 74.0, 12.2, 79, 34.5, 'Starting lean frame.'],
        ['2026-12-05', 77.2, 13.0, 80.5, 35.8, '+3.2kg gained cleanly, arms up +1.3cm.'],
      ],
      note: {
        category: 'Nutrition',
        title: 'Peanut-Free Calorie Boost',
        content: 'Replaced peanut butter in Meal 3 with 30g almonds and extra olive oil + 2 Medjool dates pre-workout.',
        pinned: 1,
      },
      photos: [
        { file: 'front.svg', pose: 'Front', date: '2026-12-05', weight: 77.2, scale: 1.06, note: 'Lean mass gain check-in.' },
        { file: 'upper.svg', pose: 'Upper Body', date: '2026-12-05', weight: 77.2, scale: 1.08, note: 'Shoulder & arm fullness.' },
      ],
    },
    {
      code: 'ZG-0008',
      name: 'Shilan Duhoki',
      gender: 'female',
      age: 29,
      phone: '+964 750 441 7209',
      platform: 'Telegram',
      handle: '@shilan_duhoki',
      height: 167,
      startW: 73.5,
      currentW: 70.0,
      targetW: 62.0,
      bf: 26.5,
      goal: 'Fat Loss',
      activity: 'Light',
      location: 'Home Gym',
      status: 'Active',
      alert: 'Lower back stiffness from long teaching hours: emphasize core bracing & dumbbell RDL.',
      summary: 'High school teacher in Duhok training at home with dumbbells & resistance bands 3x/week.',
      joined: '2026-11-09',
      courseTpl: fullBody,
      foodTpl: femaleFood,
      accent: '#f59e0b',
      answers: [
        [1, 'Lose 11kg safely and strengthen lower back.', 0],
        [2, 'Teacher standing in class 6 hours/day.', 0],
        [6, 'Occasional lower back ache in evenings.', 1],
        [11, '3 days/week at home.', 0],
        [13, 'Adjustable dumbbells up to 15kg + resistance bands.', 0],
        [17, 'No allergies.', 0],
        [25, '8/10 committed, prefer Telegram.', 0],
      ],
      checkins: [
        ['2026-11-09', 73.5, 28.5, 83, 29.0, 'Baseline home setup intake.'],
        ['2026-12-09', 70.0, 26.5, 79, 28.8, 'Down 3.5kg in first month, back pain improved!'],
      ],
      note: {
        category: 'Injury / Health',
        title: 'Lower Back Posture Progress',
        content: 'Planks and glute bridges reduced her evening back stiffness significantly after week 3.',
        pinned: 0,
      },
      photos: [
        { file: 'front.svg', pose: 'Front', date: '2026-12-09', weight: 70.0, scale: 0.96, note: 'Month 1 Telegram check-in.' },
        { file: 'left-side.svg', pose: 'Left Side', date: '2026-12-09', weight: 70.0, scale: 0.96, note: 'Side posture check.' },
      ],
    },
    {
      code: 'ZG-0009',
      name: 'Dana Hewleri',
      gender: 'male',
      age: 21,
      phone: '+964 751 903 6112',
      platform: 'TikTok',
      handle: '@dana.hewlery',
      height: 176,
      startW: 67.5,
      currentW: 69.0,
      targetW: 76.0,
      bf: 12.0,
      goal: 'Strength',
      activity: 'Very Active',
      location: 'Commercial Gym',
      status: 'Active',
      alert: '',
      summary: 'University engineering student focused on bench/squat strength and filling out upper frame.',
      joined: '2026-11-18',
      courseTpl: upperLower,
      foodTpl: bulkFood,
      accent: '#8b5cf6',
      answers: [
        [1, 'Gain strength on compound lifts and hit 76kg.', 0],
        [2, 'Student, plays football once a week.', 0],
        [6, 'No injuries.', 0],
        [11, '4 days/week.', 0],
        [13, 'Commercial gym in Erbil.', 0],
        [18, 'Rice, chicken, eggs, oats, bananas, honey.', 0],
        [25, '10/10 ready to train hard!', 0],
      ],
      checkins: [
        ['2026-11-18', 67.5, 11.8, 75, 32.5, 'Initial assessment.'],
        ['2026-12-11', 69.0, 12.0, 76, 33.2, 'Squat up +10kg in 3 weeks.'],
      ],
      note: {
        category: 'Training',
        title: 'Compound Lift Targets',
        content: 'Keep 2 reps in reserve on barbell squats so recovery remains high for weekly football match.',
        pinned: 0,
      },
      photos: [
        { file: 'front.svg', pose: 'Front', date: '2026-12-11', weight: 69.0, scale: 1.03, note: 'Week 3 check-in.' },
        { file: 'back.svg', pose: 'Back', date: '2026-12-11', weight: 69.0, scale: 1.03, note: 'Upper back baseline.' },
      ],
    },
    {
      code: 'ZG-0010',
      name: 'Narin Kirkuki',
      gender: 'female',
      age: 33,
      phone: '+964 750 662 9012',
      platform: 'WhatsApp',
      handle: '+964 750 662 9012',
      height: 161,
      startW: 66.0,
      currentW: 64.2,
      targetW: 59.0,
      bf: 25.5,
      goal: 'Body Recomp',
      activity: 'Light',
      location: 'Commercial Gym',
      status: 'Needs Update',
      alert: 'Gluten sensitivity: avoid wheat bread and regular pasta; use rice, potatoes, and oats.',
      summary: 'Pharmacist from Kirkuk. Needs Phase 2 plan update after completing first 4 weeks.',
      joined: '2026-11-06',
      courseTpl: fullBody,
      foodTpl: undefined,
      accent: '#14b8a6',
      answers: [
        [1, 'Drop down to 59kg and tighten midsection.', 0],
        [2, 'Pharmacist standing most of the shift.', 0],
        [6, 'No injuries.', 0],
        [11, '3-4 days/week.', 0],
        [17, 'Gluten-sensitive: bloat from bread and wheat pasta.', 1],
        [18, 'Rice, sweet potatoes, grilled chicken, yogurt, fruit.', 0],
        [25, '9/10 committed; check in via WhatsApp.', 0],
      ],
      checkins: [
        ['2026-11-06', 66.0, 26.8, 78, 28.0, 'Baseline assessment.'],
        ['2026-12-06', 64.2, 25.5, 75, 28.0, 'Down 1.8kg and 3cm waist. Needs new Phase 2 food plan.'],
      ],
      note: {
        category: 'Payment / Plan',
        title: 'Phase 2 Food Plan Due',
        content: 'Renewed for Month 2. Build gluten-free 1,750 kcal plan using rice & sweet potatoes only.',
        pinned: 1,
      },
      photos: [
        { file: 'front.svg', pose: 'Front', date: '2026-12-06', weight: 64.2, scale: 0.99, note: 'Month 1 completion photo.' },
        { file: 'right-side.svg', pose: 'Right Side', date: '2026-12-06', weight: 64.2, scale: 0.99, note: 'Side comparison.' },
      ],
    },
    {
      code: 'ZG-0011',
      name: 'Zhiyar Halabja',
      gender: 'male',
      age: 27,
      phone: '+964 771 205 8844',
      platform: 'Instagram',
      handle: '@zhiyar_fit',
      height: 181,
      startW: 96.0,
      currentW: 90.8,
      targetW: 85.0,
      bf: 21.0,
      goal: 'Fat Loss',
      activity: 'Moderate',
      location: 'Commercial Gym',
      status: 'Active',
      alert: '',
      summary: 'Accountant from Halabja making rapid fat-loss progress while keeping strength up.',
      joined: '2026-10-25',
      courseTpl: upperLower,
      foodTpl: cutFood,
      accent: '#22c55e',
      answers: [
        [1, 'Reach 85kg athletic build before spring.', 0],
        [2, 'Accountant, desk job 8h/day.', 0],
        [3, '7 hours per night.', 0],
        [4, 'Moderate stress (5/10).', 0],
        [5, 'Trained 1 year previously.', 0],
        [6, 'No pain or surgeries.', 0],
        [7, 'None.', 0],
        [8, 'None.', 0],
        [9, 'No issues.', 0],
        [10, 'None.', 0],
        [11, '4 days/week.', 0],
        [12, '75 mins at 7 PM.', 0],
        [13, 'Full commercial gym.', 0],
        [14, 'Back width, shoulders, core.', 0],
        [15, 'Incline walk 20 mins post-workout.', 0],
        [16, 'Eggs breakfast, kebab/rice lunch, light dinner.', 0],
        [17, 'No allergies.', 0],
        [18, 'Chicken, beef, rice, eggs, apples, broccoli.', 0],
        [19, '2.5L water, 2 black coffees daily.', 0],
        [20, 'Home cooked + meal prep, 4 meals/day.', 0],
        [21, 'Whey protein + omega-3.', 0],
        [22, 'Moderate everyday grocery budget.', 0],
        [23, 'Weekend family dinners.', 0],
        [24, 'Spring mountain hike & personal fitness goal.', 0],
        [25, '9/10 committed!', 0],
      ],
      checkins: [
        ['2026-10-25', 96.0, 24.5, 100, 37.0, 'Baseline weight.'],
        ['2026-11-18', 93.2, 22.8, 96.5, 37.1, 'Steady 0.8kg/week drop.'],
        ['2026-12-12', 90.8, 21.0, 93.5, 37.2, 'Down 5.2kg total!'],
      ],
      note: {
        category: 'Check-in',
        title: 'Strong 7-Week Progress',
        content: 'Lost 6.5cm on waist while arms slightly increased. Keep calories steady for 2 more weeks.',
        pinned: 1,
      },
      photos: [
        { file: 'week1-front.svg', pose: 'Front', date: '2026-10-25', weight: 96.0, scale: 0.91, note: 'Week 1 start.' },
        { file: 'week7-front.svg', pose: 'Front', date: '2026-12-12', weight: 90.8, scale: 1.03, note: 'Week 7 front progress.' },
        { file: 'week7-side.svg', pose: 'Right Side', date: '2026-12-12', weight: 90.8, scale: 1.03, note: 'Week 7 waist reduction.' },
      ],
    },
  ];

  let addedCount = 0;
  for (const kp of kurdishPlayers) {
    const exists = db.prepare('SELECT id FROM players WHERE full_name = ?').get(kp.name);
    if (exists) continue;

    const assignedCode = generateNextPlayerCode(db);
    const pid = Number(
      insertPlayer.run(
        assignedCode,
        kp.name,
        kp.gender,
        kp.age,
        kp.phone,
        kp.platform,
        kp.handle,
        kp.height,
        kp.startW,
        kp.currentW,
        kp.targetW,
        kp.bf,
        kp.goal,
        kp.activity,
        kp.location,
        kp.status,
        kp.alert,
        kp.summary,
        adminId,
        adminId,
        kp.joined,
      ).lastInsertRowid,
    );

    for (const [qNum, ans, flagged] of kp.answers) {
      insertAns.run(pid, qNum, ans, flagged, adminId);
    }

    for (const [date, w, bf, waist, arms, note] of kp.checkins) {
      insertCheckin.run(pid, date, w, bf, waist, null, arms, 9, note, adminId);
    }

    insertNote.run(pid, kp.note.category, kp.note.title, kp.note.content, kp.note.pinned, adminId);

    if (kp.courseTpl) {
      db.prepare(
        `INSERT INTO player_courses (player_id, title, goal, level, days_per_week, start_date, duration_weeks, cardio_notes, coach_notes, days_json, is_active, source_template_id, created_by_admin_id)
         VALUES (?, ?, ?, ?, ?, ?, 8, ?, '', ?, 1, ?, ?)`,
      ).run(
        pid,
        `${kp.name.split(' ')[0]} · ${kp.courseTpl.title}`,
        kp.goal,
        kp.courseTpl.level,
        kp.courseTpl.days_per_week,
        kp.joined,
        kp.courseTpl.cardio_notes,
        kp.courseTpl.days_json,
        kp.courseTpl.id,
        adminId,
      );
    }

    if (kp.foodTpl) {
      db.prepare(
        `INSERT INTO player_food_plans (player_id, title, goal, start_date, target_calories, target_protein, target_carbs, target_fats, water_liters, supplements, coach_notes, meals_json, is_active, source_template_id, created_by_admin_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, 1, ?, ?)`,
      ).run(
        pid,
        `${kp.name.split(' ')[0]} · ${kp.foodTpl.title}`,
        kp.goal,
        kp.joined,
        kp.foodTpl.target_calories,
        kp.foodTpl.target_protein,
        kp.foodTpl.target_carbs,
        kp.foodTpl.target_fats,
        kp.foodTpl.water_liters,
        kp.foodTpl.supplements,
        kp.foodTpl.meals_json,
        kp.foodTpl.id,
        adminId,
      );
    }

    const dir = path.join(UPLOADS_DIR, 'players', String(pid));
    fs.mkdirSync(dir, { recursive: true });
    for (const ph of kp.photos) {
      const fullPath = path.join(dir, ph.file);
      const svg = createDemoPhotoSvg(kp.name, ph.pose, ph.date, `${ph.weight} kg`, kp.accent, ph.scale, kp.gender);
      fs.writeFileSync(fullPath, svg, 'utf8');
      insertPhoto.run(
        pid,
        `players/${pid}/${ph.file}`,
        ph.file,
        'image/svg+xml',
        Buffer.byteLength(svg, 'utf8'),
        ph.pose,
        ph.date,
        ph.weight,
        ph.note,
        adminId,
      );
    }

    writeSeededAvatar(db, 'players', pid, kp.name, kp.accent, kp.gender);
    addedCount += 1;
  }

  setSetting(db, 'seeded_kurdish_7', 'true');
  return addedCount;
}

/**
 * Links any pre-seeded records created prior to owner setup to the new Owner account.
 */
export function assignOrphanSeededRecords(db: DatabaseSync, adminId: number): void {
  db.prepare(
    `UPDATE players
     SET assigned_admin_id = COALESCE(assigned_admin_id, ?),
         created_by_admin_id = COALESCE(created_by_admin_id, ?)
     WHERE assigned_admin_id IS NULL OR created_by_admin_id IS NULL`,
  ).run(adminId, adminId);
  db.prepare('UPDATE player_answers SET updated_by_admin_id = ? WHERE updated_by_admin_id IS NULL').run(adminId);
  db.prepare('UPDATE player_photos SET uploaded_by_admin_id = ? WHERE uploaded_by_admin_id IS NULL').run(adminId);
  db.prepare('UPDATE player_checkins SET recorded_by_admin_id = ? WHERE recorded_by_admin_id IS NULL').run(adminId);
  db.prepare('UPDATE player_notes SET author_admin_id = ? WHERE author_admin_id IS NULL').run(adminId);
  db.prepare('UPDATE player_courses SET created_by_admin_id = ? WHERE created_by_admin_id IS NULL').run(adminId);
  db.prepare('UPDATE player_food_plans SET created_by_admin_id = ? WHERE created_by_admin_id IS NULL').run(adminId);
  db.prepare('UPDATE course_templates SET created_by_admin_id = ? WHERE created_by_admin_id IS NULL').run(adminId);
  db.prepare('UPDATE food_plan_templates SET created_by_admin_id = ? WHERE created_by_admin_id IS NULL').run(adminId);
}

