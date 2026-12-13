import { translateLevel, type Language } from '../i18n/translations';
import type { IntakeQuestionDef, PlayerCourse, PlayerFoodPlan, PlayerSummary } from '../types';

export function calcBmi(weightKg?: number | null, heightCm?: number | null): { value: string; label: string } | null {
  if (!weightKg || !heightCm || heightCm <= 0) return null;
  const meters = heightCm / 100;
  const bmi = weightKg / (meters * meters);
  let label = 'Normal';
  if (bmi < 18.5) label = 'Underweight';
  else if (bmi < 25) label = 'Healthy';
  else if (bmi < 30) label = 'Overweight';
  else label = 'Obese';
  return { value: bmi.toFixed(1), label };
}

export function calcMacroEstimate(
  player: Pick<PlayerSummary, 'gender' | 'age' | 'current_weight_kg' | 'height_cm' | 'activity_level' | 'goal'>,
) {
  const weight = player.current_weight_kg || 75;
  const height = player.height_cm || 175;
  const age = player.age || 28;
  const genderOffset = player.gender === 'female' ? -161 : 5;
  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + genderOffset);

  const multMap: Record<string, number> = {
    Sedentary: 1.2,
    Light: 1.375,
    Moderate: 1.55,
    'Very Active': 1.725,
    Athlete: 1.9,
  };
  const multiplier = multMap[player.activity_level] || 1.55;
  const tdee = Math.round(bmr * multiplier);

  let targetCalories = tdee;
  if (player.goal === 'Fat Loss') targetCalories = Math.max(1300, tdee - 450);
  else if (player.goal === 'Muscle Gain') targetCalories = tdee + 350;
  else if (player.goal === 'Body Recomp') targetCalories = tdee - 150;

  const proteinG = Math.round(weight * 2.0);
  const fatsG = Math.round((targetCalories * 0.27) / 9);
  const carbsG = Math.max(60, Math.round((targetCalories - proteinG * 4 - fatsG * 9) / 4));

  return { bmr, tdee, targetCalories, proteinG, carbsG, fatsG };
}

export function sumFoodPlanMacros(meals: PlayerFoodPlan['meals']) {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fats = 0;
  for (const meal of meals) {
    for (const item of meal.items || []) {
      calories += Number(item.calories) || 0;
      protein += Number(item.protein) || 0;
      carbs += Number(item.carbs) || 0;
      fats += Number(item.fats) || 0;
    }
  }
  return {
    calories: Math.round(calories),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fats: Math.round(fats),
  };
}

export function formatQuestionsForSocialMedia(
  gymName: string,
  questions: IntakeQuestionDef[],
  lang: Language = 'en',
): string {
  const lines =
    lang === 'ku'
      ? [
          `*${gymName} · فۆرمی هەڵسەنگاندنی یاریزانی نوێ (٢٥ پرسیار)*`,
          `تکایە ناوی تەواو، تەمەن، کێش (کگم)، باڵا (سم)، وەڵامی پرسیارەکان (١-٢٥) و ٢-٣ وێنەی لەشت (پێشەوە / تەنیشت / پشتەوە) بنێرە:`,
          '',
        ]
      : [
          `*${gymName} · New Client Assessment (25 Questions)*`,
          `Please reply with your Name, Age, Weight (kg), Height (cm), your answers (1-25), and 2-3 clear body photos (Front / Side / Back):`,
          '',
        ];
  for (const q of questions) {
    lines.push(`${q.number}. ${q.label}`);
  }
  return lines.join('\n');
}

export function formatCourseForSocialMedia(
  gymName: string,
  playerName: string,
  course: PlayerCourse,
  lang: Language = 'en',
): string {
  const lines =
    lang === 'ku'
      ? [
          `*${gymName} · کۆرسی ڕاهێنانی جیم*`,
          `یاریزان: ${playerName}`,
          `پرۆگرام: ${course.title}`,
          `${course.days_per_week} ڕۆژ لە هەفتەدا · ئاست: ${translateLevel(course.level, lang)} · ماوە: ${course.duration_weeks} هەفتە`,
          '',
        ]
      : [
          `*${gymName} · GYM TRAINING COURSE*`,
          `Client: ${playerName}`,
          `Program: ${course.title}`,
          `Split: ${course.days_per_week} Days/Week · Level: ${course.level} · Duration: ${course.duration_weeks} Weeks`,
          '',
        ];

  for (const day of course.days) {
    lines.push(`*${day.title}*`);
    if (day.warmup) lines.push(`${lang === 'ku' ? 'گەرمکردن' : 'Warm-up'}: ${day.warmup}`);
    day.exercises.forEach((ex, idx) => {
      const restLabel = lang === 'ku' ? 'پشوو' : 'Rest';
      const tempoLabel = lang === 'ku' ? 'خێرایی جوڵە' : 'Tempo';
      const details = `${ex.sets} x ${ex.reps}${ex.rest ? ` · ${restLabel} ${ex.rest}` : ''}${ex.tempo ? ` · ${tempoLabel} ${ex.tempo}` : ''}`;
      lines.push(`${idx + 1}. ${ex.name}: ${details}`);
      if (ex.notes) lines.push(`   ${lang === 'ku' ? 'تێبینی' : 'Note'}: ${ex.notes}`);
    });
    lines.push('');
  }

  if (course.cardio_notes) {
    lines.push(`*${lang === 'ku' ? 'کاردیۆ و هەنگاو' : 'Cardio & Steps'}:* ${course.cardio_notes}`);
  }
  if (course.coach_notes) {
    lines.push(`*${lang === 'ku' ? 'تێبینی ڕاهێنەر' : 'Coach Notes'}:* ${course.coach_notes}`);
  }
  return lines.join('\n');
}

export function formatFoodPlanForSocialMedia(
  gymName: string,
  playerName: string,
  plan: PlayerFoodPlan,
  lang: Language = 'en',
): string {
  const totals = sumFoodPlanMacros(plan.meals);
  const lines =
    lang === 'ku'
      ? [
          `*${gymName} · پرۆگرامی خۆراک*`,
          `یاریزان: ${playerName}`,
          `پرۆگرام: ${plan.title}`,
          `ئامانجی ڕۆژانە: ${plan.target_calories} کالۆری (پ: ${plan.target_protein}گ · ک: ${plan.target_carbs}گ · چ: ${plan.target_fats}گ)`,
          `کۆی پرۆگرام: ${totals.calories} کالۆری (پ: ${totals.protein}گ · ک: ${totals.carbs}گ · چ: ${totals.fats}گ)`,
          `ئاوی ڕۆژانە: ${plan.water_liters} لیتر`,
          '',
        ]
      : [
          `*${gymName} · NUTRITION & FOOD PLAN*`,
          `Client: ${playerName}`,
          `Plan: ${plan.title}`,
          `Daily Target: ${plan.target_calories} kcal (P: ${plan.target_protein}g · C: ${plan.target_carbs}g · F: ${plan.target_fats}g)`,
          `Planned Total: ${totals.calories} kcal (P: ${totals.protein}g · C: ${totals.carbs}g · F: ${totals.fats}g)`,
          `Water Target: ${plan.water_liters}L / day`,
          '',
        ];

  for (const meal of plan.meals) {
    lines.push(`*${meal.name}*${meal.timeHint ? ` (${meal.timeHint})` : ''}`);
    for (const item of meal.items) {
      const unitLabel = lang === 'ku' ? 'کالۆری' : 'kcal';
      lines.push(`- ${item.foodName}: ${item.quantityLabel} (${Math.round(item.calories)} ${unitLabel})`);
    }
    if (meal.notes) lines.push(`  ${lang === 'ku' ? 'تێبینی' : 'Note'}: ${meal.notes}`);
    lines.push('');
  }

  if (plan.supplements) {
    lines.push(`*${lang === 'ku' ? 'تەواوکەرەکان' : 'Supplements'}:* ${plan.supplements}`);
  }
  if (plan.coach_notes) {
    lines.push(`*${lang === 'ku' ? 'تێبینی خۆراک' : 'Coach Notes'}:* ${plan.coach_notes}`);
  }
  return lines.join('\n');
}

const KURDISH_MONTHS = [
  'کانوونی دووەم',
  'شوبات',
  'ئازار',
  'نیسان',
  'ئایار',
  'حوزەیران',
  'تەمووز',
  'ئاب',
  'ئەیلوول',
  'تشرینی یەکەم',
  'تشرینی دووەم',
  'کانوونی یەکەم',
];

export function formatDateShort(dateStr?: string | null, lang: Language = 'en'): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  if (lang === 'ku') {
    return `${d.getDate()} ${KURDISH_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
