import type { muscleGroup } from '../schema/index.ts';

type CatalogExercise = {
  name: string;
  muscle: (typeof muscleGroup.enumValues)[number];
  /** Другие написания того же движения. Разные хваты и тренажёры — разные упражнения. */
  aliases?: string[];
};

export const catalogExercises: CatalogExercise[] = [
  // Грудь
  {
    name: 'Barbell Bench Press',
    muscle: 'chest',
    aliases: ['Жим штанги лёжа', 'Flat Bench Press'],
  },
  {
    name: 'Dumbbell Incline Press',
    muscle: 'chest',
    aliases: ['DB Incline Press', 'Жим гантелей лёжа на наклонной скамье'],
  },
  { name: 'Dumbbell Bench Press', muscle: 'chest', aliases: ['DB Bench Press'] },
  { name: 'Incline Press', muscle: 'chest' },
  {
    name: 'Smith Machine Incline Press',
    muscle: 'chest',
    aliases: ['Smith Incline Press', 'Жим в Смите на наклонной скамье'],
  },
  {
    name: 'Hammer Strength Bench Press',
    muscle: 'chest',
    aliases: ['Hammer Bench Press', 'Hammer Press', 'Жим в хаммере'],
  },
  { name: 'Machine Bench Press', muscle: 'chest', aliases: ['Machine Flat Bench Press'] },
  {
    name: 'Pec Deck',
    muscle: 'chest',
    aliases: ['Pec Fly', 'Бабочка'],
  },
  {
    name: 'Cable Crossover',
    muscle: 'chest',
    aliases: ['Сведения в кроссовере', 'Сведение в кроссовере'],
  },
  {
    name: 'Low Cable Crossover',
    muscle: 'chest',
    aliases: ['Lower Chest Cable Pull', 'Сведения в кроссовере с нижнего положения блока'],
  },
  { name: 'Dips', muscle: 'chest', aliases: ['Bar Dips', 'Отжимания на брусьях'] },

  // Спина
  { name: 'Lat Pulldown', muscle: 'back', aliases: ['Тяга вертикального блока'] },
  {
    name: 'Wide-Grip Lat Pulldown',
    muscle: 'back',
    aliases: ['Lat Pulldown (широкий хват)', 'Тяга вертикального блока широким хватом'],
  },
  {
    name: 'Reverse-Grip Lat Pulldown',
    muscle: 'back',
    aliases: ['Тяга вертикального блока обратным хватом'],
  },
  { name: 'Pull-Up', muscle: 'back', aliases: ['Pull Ups', 'Подтягивания широким хватом'] },
  { name: 'Cable Row', muscle: 'back', aliases: ['Тяга горизонтального блока'] },
  {
    name: 'Close-Grip Cable Row',
    muscle: 'back',
    aliases: ['Тяга горизонтального блока узкой ручкой'],
  },
  { name: 'Wide-Grip Cable Row', muscle: 'back' },
  { name: 'Neutral-Grip Cable Row', muscle: 'back' },
  { name: 'Chest-Supported Row', muscle: 'back', aliases: ['Chest-Supported Machine Row'] },
  { name: 'T-Bar Row', muscle: 'back', aliases: ['Chest-Supported T-Bar Row'] },
  { name: 'Barbell Row', muscle: 'back', aliases: ['Тяга штанги к поясу в наклоне прямым хватом'] },
  { name: 'Hammer Strength Row', muscle: 'back', aliases: ['Тяга горизонтального хаммера'] },
  { name: 'Cable Pullover', muscle: 'back', aliases: ['Пуловер на блоке', 'Пуллловер на блоке'] },
  { name: 'Deadlift', muscle: 'back', aliases: ['Становая тяга'] },
  { name: 'Hyperextension', muscle: 'back', aliases: ['Hyperextention', 'Гиперэкстензия'] },

  // Плечи
  { name: 'Shoulder Press', muscle: 'shoulders' },
  {
    name: 'Dumbbell Shoulder Press',
    muscle: 'shoulders',
    aliases: ['Overhead DB Press', 'Жим гантелей сидя'],
  },
  {
    name: 'Lateral Raise',
    muscle: 'shoulders',
    aliases: ['Lateral Raises', 'Махи гантелей в стороны', 'Разведение гантелей в стороны'],
  },
  {
    name: 'Cable Lateral Raise',
    muscle: 'shoulders',
    aliases: ['Cable Lateral Raises', 'Махи в стороны на блоке'],
  },
  { name: 'Machine Lateral Raise', muscle: 'shoulders', aliases: ['Machine Lateral Raises'] },
  { name: 'Rear Delt Fly', muscle: 'shoulders', aliases: ['Reverse Fly', 'Обратная бабочка'] },
  { name: 'Dumbbell Rear Delt Fly', muscle: 'shoulders', aliases: ['DB Rear Delt Fly'] },
  { name: 'Upright Row', muscle: 'shoulders', aliases: ['Тяга штанги к подбородку'] },
  { name: 'Shrug', muscle: 'shoulders', aliases: ['Shrugs'] },
  { name: 'Dumbbell Shrug', muscle: 'shoulders', aliases: ['DB Shrugs', 'Шраги с гантелями'] },
  {
    name: 'Plate Raise',
    muscle: 'shoulders',
    aliases: ['Plate Rising', 'Подъём блина руками над головой'],
  },

  // Бицепс и предплечья
  { name: 'Barbell Curl', muscle: 'biceps', aliases: ['Curls'] },
  { name: 'EZ-Bar Curl', muscle: 'biceps', aliases: ['EZ Bicep'] },
  {
    name: 'Cable Curl',
    muscle: 'biceps',
    aliases: ['Cable Curls', 'Cable Bicep Curls', 'Bicep Cable Curls', 'Бицепс на блоке'],
  },
  { name: 'Bayesian Curl', muscle: 'biceps', aliases: ['Bayesian Curls'] },
  { name: 'Preacher Curl', muscle: 'biceps', aliases: ['Preacher Curls'] },
  {
    name: 'Dumbbell Preacher Curl',
    muscle: 'biceps',
    aliases: ['DB Preacher Curls', 'Preacher DB Curls'],
  },
  {
    name: 'Machine Preacher Curl',
    muscle: 'biceps',
    aliases: ['Machine Preacher Curls', 'Бицепс в тренажёре'],
  },
  { name: 'Cross-Body Hammer Curl', muscle: 'biceps', aliases: ['Cross-Body DB Hammer Curls'] },
  { name: 'Wrist Curl', muscle: 'forearms', aliases: ['Forearms', 'Кисть с гантелью'] },

  // Трицепс
  {
    name: 'Skull Crusher',
    muscle: 'triceps',
    aliases: ['Skullcrushers', 'Scull Crushers', 'DB Skullcrushers'],
  },
  {
    name: 'Lying Dumbbell Extension',
    muscle: 'triceps',
    aliases: ['French DB Press', 'Французский жим гантелей лёжа'],
  },
  {
    name: 'Triceps Pushdown',
    muscle: 'triceps',
    aliases: [
      'Tricep Pushdown',
      'Трицепс на блоке прямой ручкой',
      'Трицепс на блоке с прямой ручкой',
    ],
  },
  { name: 'Rope Triceps Pushdown', muscle: 'triceps', aliases: ['Трицепс на блоке с канатом'] },
  { name: 'Triceps Extension', muscle: 'triceps', aliases: ['Tricep Extension'] },
  {
    name: 'Overhead Triceps Extension',
    muscle: 'triceps',
    aliases: ['Overhead Tricep Extension', 'Overhead Tricep Extensions'],
  },
  {
    name: 'Overhead Dumbbell Extension',
    muscle: 'triceps',
    aliases: ['Overhead DB Tricep Extension', 'Tricep Dumbbell Overhead'],
  },
  {
    name: 'Machine Triceps Press',
    muscle: 'triceps',
    aliases: ['Tricep Press Machine', 'Tricep Machine'],
  },

  // Ноги и ягодицы
  { name: 'Barbell Squat', muscle: 'quads', aliases: ['Присед со штангой', 'Присяд со штангой'] },
  { name: 'Leg Press', muscle: 'quads', aliases: ['Жим ногами'] },
  {
    name: 'Leg Extension',
    muscle: 'quads',
    aliases: ['Leg Extensions', 'Разгибание ног в тренажёре'],
  },
  { name: 'Bulgarian Split Squat', muscle: 'quads', aliases: ['Болгарские выпады'] },
  { name: 'Leg Curl', muscle: 'hamstrings', aliases: ['Leg Curls', 'Сгибание ног в тренажёре'] },
  { name: 'Romanian Deadlift', muscle: 'hamstrings', aliases: ['Румынская тяга'] },
  { name: 'Glute Machine', muscle: 'glutes', aliases: ['Ass', 'Ass (тренажер)'] },
  { name: 'Hip Adduction', muscle: 'hips', aliases: ['Sdviganie nog', 'Сведения ног в тренажёре'] },
  {
    name: 'Hip Abduction',
    muscle: 'hips',
    aliases: ['Razdviganie nog', 'Разведение ног в тренажёре'],
  },
  { name: 'Calf Raise', muscle: 'calves', aliases: ['Calves'] },
  {
    name: 'Seated Calf Raise',
    muscle: 'calves',
    aliases: ['Seated Calves', 'Икры сидя', 'Икры сидя в тренажёре'],
  },
  { name: 'Angled Calf Raise', muscle: 'calves', aliases: ['Angled Seated Calves'] },

  // Пресс и кардио
  { name: 'Abs', muscle: 'abs' },
  { name: 'Ab Crunch Machine', muscle: 'abs', aliases: ['Abs Machine'] },
  { name: 'Decline Crunch', muscle: 'abs', aliases: ['Полускручивания на наклонной скамье'] },
  { name: 'Hanging Leg Raise', muscle: 'abs', aliases: ['Подъём ног на брусьях'] },
  { name: 'Cardio', muscle: 'cardio' },
];
