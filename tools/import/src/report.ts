import type { Resolved, ResolvedWorkout } from './resolve.ts';
import { measurementFields, type ParsedSet } from './types.ts';

const typeNames = { push: 'Push', pull: 'Pull', leg: 'Legs', upper: 'Upper', lower: 'Lower' };

const tally = <T>(list: T[], key: (item: T) => string) => {
  const counts = new Map<string, number>();
  for (const item of list) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return [...counts];
};

const cell = (value: string) => value.replace(/\|/g, '\\|').replace(/\n+/g, ' ');

const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => '---'), ...rows]
    .map((row) => `| ${row.map(cell).join(' | ')} |`)
    .join('\n');

function formatSet(set: ParsedSet) {
  const unit = set.unit === 'lbs' ? ' lbs' : '';
  const extra = set.extraWeight === null ? '' : ` + ${set.extraWeight} ${set.extraUnit}`;
  const weight = set.weight === null ? '' : `${set.weight}${unit}${extra}`;
  const amount =
    set.durationSec !== null ? `${set.durationSec} с` : set.reps === null ? '?' : `${set.reps}`;
  const side = set.side ? ` ${set.side}` : '';
  const text = `${weight ? `${weight}×` : ''}${amount}${side}${set.warmup ? ' (разминка)' : ''}`;
  return `${text}${set.done ? '' : ' (не засчитан)'}${set.note ? ` «${set.note}»` : ''}`;
}

function formatWorkout(workout: ResolvedWorkout) {
  const lines = workout.exercises.map((entry) => {
    const sets = entry.skipped ? 'пропущено' : entry.sets.map(formatSet).join(', ');
    return `- **${entry.exercise}**: ${sets}${entry.note ? ` · _${entry.note}_` : ''}`;
  });
  return lines.join('\n');
}

const withOriginal = (workout: ResolvedWorkout) =>
  [
    `### ${workout.date} · ${typeNames[workout.type]} · сообщение ${workout.messageId}`,
    workout.reviewReason ? `**Пометка:** ${workout.reviewReason}` : '',
    'Как записано в канале:',
    `\`\`\`text\n${workout.sourceText.trim().replace(/\n{2,}/g, '\n')}\n\`\`\``,
    'Что попадёт в базу:',
    formatWorkout(workout),
  ]
    .filter(Boolean)
    .join('\n\n');

export function buildReport(data: Resolved, doubtful: string[]) {
  const { workouts } = data;
  const exercises = workouts.flatMap((item) => item.exercises);
  const sets = exercises.flatMap((item) => item.sets);
  const flagged = workouts.filter((item) => item.reviewReason);
  const unsure = new Set(doubtful.map((name) => name.toLowerCase()));
  const custom = tally(
    exercises.filter((item) => item.custom),
    (item) => `${item.exercise}\n${item.muscle}`,
  );
  const unfinished = workouts.flatMap((workout) =>
    workout.exercises.flatMap((entry) =>
      entry.skipped
        ? []
        : entry.sets
            .filter((set) => !set.done)
            .map((set) => [workout.date, entry.exercise, formatSet({ ...set, done: true })]),
    ),
  );
  const sample = workouts.filter((_, index) => index % 25 === 12);

  return [
    '# Импорт из Telegram: пробный прогон',
    'Ничего не загружено. Этот файл лежит только на вашем компьютере и в репозиторий не попадает.',

    '## Итог',
    table(
      ['Что', 'Сколько'],
      [
        ['Тренировки', `${workouts.length}`],
        ...tally(workouts, (item) => item.date.slice(0, 4)).map(([year, n]) => [
          `— за ${year}`,
          `${n}`,
        ]),
        ...tally(workouts, (item) => typeNames[item.type]).map(([type, n]) => [
          `— ${type}`,
          `${n}`,
        ]),
        ['Упражнения в тренировках', `${exercises.length}`],
        [
          '— из них пропущены (в статистику не идут)',
          `${exercises.filter((e) => e.skipped).length}`,
        ],
        ['Подходы', `${sets.length}`],
        ['— из них засчитаны', `${sets.filter((set) => set.done).length}`],
        ['Замеры', `${data.measurements.length}`],
        ['Фото', `${data.photos.length}`],
        ['— из них с примерной датой', `${data.photos.filter((p) => p.dateApproximate).length}`],
      ],
    ),

    ...(data.unresolved.length
      ? [
          '## Названия без пары (загрузка не пойдёт)',
          table(
            ['Название', 'Раз'],
            data.unresolved.map((item) => [item.name, `${item.count}`]),
          ),
        ]
      : []),

    '## Что я принял по умолчанию',
    [
      '- Пустое упражнение без подходов («FOREARMS» и ничего ниже) считается пропущенным.',
      '- Цифры под «скип» и другими отказами не засчитываются.',
      '- Подход без повторов («45кг*») и с нулём повторов не засчитывается.',
      '- Запись «40/25»: в подход идут 40 повторов, «40/25» остаётся в заметке.',
      '- У постов, перенесённых пачкой, дата замеров и фото взята у ближайшей тренировки перед ними.',
      `- Залы: ${data.gyms.length ? data.gyms.join(', ') : 'не заданы, все тренировки без зала'}.`,
    ].join('\n'),

    `## Тренировки с пометкой «проверить»: ${flagged.length}`,
    'Они загрузятся как есть, а пометка останется в приложении.',
    ...flagged.map(withOriginal),

    `## Подходы, которые не засчитаны: ${unfinished.length}`,
    table(['Дата', 'Упражнение', 'Подход'], unfinished),

    `## Новые упражнения: ${custom.length}`,
    'Их нет в общем справочнике, они создадутся только у вас. Английские названия дал я.',
    table(
      ['Упражнение', 'Группа мышц', 'Раз'],
      custom.sort().map(([key, n]) => [...key.split('\n'), `${n}`]),
    ),

    '## Как сведены названия',
    'Знаком ❓ отмечены те, в которых я не уверен.',
    table(
      ['', 'Как записано', 'Станет', 'Раз'],
      data.names.map((use) => [
        unsure.has(use.name.toLowerCase()) ? '❓' : '',
        use.name,
        use.exercise,
        `${use.count}`,
      ]),
    ),

    '## Замеры',
    table(
      [
        'Поле',
        ...data.measurements.map((m) => `${m.date}${m.dateApproximate ? ' (примерно)' : ''}`),
      ],
      measurementFields
        .filter((field) => data.measurements.some((m) => m.values[field] !== undefined))
        .map((field) => [field, ...data.measurements.map((m) => `${m.values[field] ?? '—'}`)]),
    ),

    '## Фото по месяцам',
    table(
      ['Месяц', 'Фото'],
      tally(data.photos, (p) => p.takenOn.slice(0, 7)).map(([m, n]) => [m, `${n}`]),
    ),

    `## Выборочная сверка: ${sample.length} тренировок`,
    ...sample.map(withOriginal),
  ].join('\n\n');
}
