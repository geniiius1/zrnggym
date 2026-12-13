export interface IntakeQuestionDef {
  number: number;
  category: string;
  label: string;
  hint: string;
}

export const DEFAULT_INTAKE_QUESTIONS: IntakeQuestionDef[] = [
  // Section 1: Goals & Lifestyle (1-5)
  {
    number: 1,
    category: 'Goals & Lifestyle',
    label: 'What is your main fitness goal and target timeline?',
    hint: 'e.g., Lose 10kg fat in 4 months, gain lean muscle, improve strength & posture',
  },
  {
    number: 2,
    category: 'Goals & Lifestyle',
    label: 'What is your daily job/occupation and daily movement level?',
    hint: 'e.g., Desk job 8h/day, student, construction/standing all day, daily step estimate',
  },
  {
    number: 3,
    category: 'Goals & Lifestyle',
    label: 'How many hours do you sleep per night and how is your sleep quality?',
    hint: 'e.g., 6-7 hours, wake up tired, trouble falling asleep',
  },
  {
    number: 4,
    category: 'Goals & Lifestyle',
    label: 'How would you rate your daily stress and energy levels (1-10)?',
    hint: 'Include high-stress times of day or afternoon energy crashes',
  },
  {
    number: 5,
    category: 'Goals & Lifestyle',
    label: 'What is your past gym/sports experience and when did you last train consistently?',
    hint: 'e.g., Complete beginner, trained 2 years ago, played football, 6 months gym experience',
  },

  // Section 2: Health, Injuries & Medical (6-10)
  {
    number: 6,
    category: 'Health & Injuries',
    label: 'Do you have any current or past joint pain, injuries, or surgeries?',
    hint: 'Lower back, knees, shoulders, neck, wrists, ankles, disc issues, etc.',
  },
  {
    number: 7,
    category: 'Health & Injuries',
    label: 'Do you have any diagnosed medical conditions?',
    hint: 'Blood pressure, diabetes, thyroid, PCOS, asthma, heart, cholesterol, anemia, etc.',
  },
  {
    number: 8,
    category: 'Health & Injuries',
    label: 'Are you currently taking any prescribed medications or hormones?',
    hint: 'List medication name and timing if relevant to training/nutrition',
  },
  {
    number: 9,
    category: 'Health & Injuries',
    label: 'Do you ever feel dizziness, chest tightness, or shortness of breath during exertion?',
    hint: 'Important safety screening before high-intensity workouts',
  },
  {
    number: 10,
    category: 'Health & Injuries',
    label: 'Are there any specific exercises or movements that cause you pain or doctor advised against?',
    hint: 'e.g., Deep squats hurt knee, overhead pressing irritates shoulder',
  },

  // Section 3: Training Schedule & Equipment (11-15)
  {
    number: 11,
    category: 'Training & Equipment',
    label: 'How many days per week can you commit to training consistently?',
    hint: 'Be realistic: 3, 4, 5, or 6 days per week',
  },
  {
    number: 12,
    category: 'Training & Equipment',
    label: 'How long can each workout be, and what time of day do you prefer to train?',
    hint: 'e.g., 60 minutes at 6:00 PM after work, or 45 minutes early morning',
  },
  {
    number: 13,
    category: 'Training & Equipment',
    label: 'Where will you train and what equipment do you have access to?',
    hint: 'Full commercial gym, small local gym, home dumbbells/bands, bodyweight only',
  },
  {
    number: 14,
    category: 'Training & Equipment',
    label: 'Which muscle groups or body areas do you want to prioritize most?',
    hint: 'e.g., Upper chest & shoulders, glutes & core, arms, overall fat reduction',
  },
  {
    number: 15,
    category: 'Training & Equipment',
    label: 'Do you currently do cardio or daily steps, and how do you feel about adding cardio?',
    hint: 'Treadmill, bike, outdoor walking, swimming, football, etc.',
  },

  // Section 4: Nutrition & Eating Habits (16-20)
  {
    number: 16,
    category: 'Nutrition & Habits',
    label: 'Describe a typical day of eating right now (breakfast, lunch, dinner, snacks).',
    hint: 'Include approximate meal times and late-night eating habits',
  },
  {
    number: 17,
    category: 'Nutrition & Habits',
    label: 'Do you have any food allergies, intolerances, or foods you strictly avoid?',
    hint: 'Lactose/dairy, gluten, nuts, seafood, pork, vegetarian, religious/personal restrictions',
  },
  {
    number: 18,
    category: 'Nutrition & Habits',
    label: 'What healthy foods do you genuinely enjoy and want included in your food plan?',
    hint: 'Proteins, carbs, fruits, local dishes you enjoy eating regularly',
  },
  {
    number: 19,
    category: 'Nutrition & Habits',
    label: 'How much water, coffee/tea, sugary drinks, or fast food do you consume daily/weekly?',
    hint: 'Include energy drinks, sodas, sugar in tea/coffee, weekend restaurant meals',
  },
  {
    number: 20,
    category: 'Nutrition & Habits',
    label: 'Who prepares your meals, and how many meals per day fit your schedule best?',
    hint: 'e.g., I cook/meal-prep myself, family cooks, eat at work; prefer 3 meals + 1 snack',
  },

  // Section 5: Supplements, Budget & Commitment (21-25)
  {
    number: 21,
    category: 'Supplements & Commitment',
    label: 'Do you take any supplements now, or are you open to basic supplements if needed?',
    hint: 'Whey protein, creatine, omega-3, vitamin D, multivitamin, or food-only preference',
  },
  {
    number: 22,
    category: 'Supplements & Commitment',
    label: 'What food & supplement budget tier works best for your meal plan?',
    hint: 'Budget-friendly everyday foods, moderate balanced, or flexible premium options',
  },
  {
    number: 23,
    category: 'Supplements & Commitment',
    label: 'What has been your biggest obstacle in past diets or training programs?',
    hint: 'e.g., Cravings at night, lack of time, getting bored, losing motivation after 3 weeks',
  },
  {
    number: 24,
    category: 'Supplements & Commitment',
    label: 'Do you have a special upcoming event, competition, or milestone date?',
    hint: 'Wedding, vacation, photo shoot, athletic tryout, or personal deadline',
  },
  {
    number: 25,
    category: 'Supplements & Commitment',
    label: 'How committed are you to following the plan (1-10) & anything else your coach should know?',
    hint: 'Final notes, check-in day preference, preferred contact channel (WhatsApp/Instagram)',
  },
];

