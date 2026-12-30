import { parseSetLine } from './sets.ts';
import type { Issue, ParsedExercise, ParsedWorkout, TypeSlug } from './types.ts';

const DATE_LINE = /^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)\s*(.*)$/;
const SEPARATOR = /^[—–\-_=]{3,}$/;
/** Слова, после которых цифры под упражнением — это остаток прошлого раза. */
const REFUSAL = /скип|skip|не хочу|не хочется|занято|не успели|не нашли|в следующий раз/i;

export const cleanLine = (line: string) =>
  line
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export const isWorkoutPost = (text: string) => DATE_LINE.test(cleanLine(text.split('\n')[0] ?? ''));

function readHeading(line: string) {
  const [, day, month, year, rest] = DATE_LINE.exec(line)!;
  const date = [
    year!.length === 2 ? `20${year}` : year,
    month!.padStart(2, '0'),
    day!.padStart(2, '0'),
  ].join('-');

  const named = /\b(push|pull|leg)s?\s*day\b|\b(upper|lower)\s*body\b/i.exec(rest!);
  const type = named ? ((named[1] ?? named[2])!.toLowerCase() as TypeSlug) : null;
  const title =
    rest!
      .replace(named?.[0] ?? '', ' ')
      .replace(/\(\s*\d[\d\s-]*[xх×]\s*[\d\s-]+\)/i, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[\s:]+$/, '') || null;

  return { date, type, title };
}

const addNote = (exercise: ParsedExercise, note: string) => {
  // Одинокий прочерк или точка ничего не сообщают.
  if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(note)) return;
  exercise.note = [exercise.note, note].filter(Boolean).join(' · ');
};

function parseBlock(lines: string[], issues: Issue[]): ParsedExercise[] {
  const exercises: ParsedExercise[] = [];
  let current: ParsedExercise | null = null;

  const open = (name: string) => {
    current = { name: name.replace(/[\s:]+$/, ''), skipped: false, note: null, sets: [] };
    exercises.push(current);
    return current;
  };

  const addSets = (exercise: ParsedExercise, line: string) => {
    const parsed = parseSetLine(line);
    if (!parsed) return false;
    if (parsed.assumedUnit) issues.push({ code: 'assumed-unit', detail: line });
    exercise.sets.push(...parsed.sets);
    return true;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!;
    const exercise = current as ParsedExercise | null;

    if (!exercise) {
      if (parseSetLine(line)) {
        issues.push({ code: 'orphan-line', detail: line });
        continue;
      }
      // Название, перенесённое на две строки: «MACHINE BICEP» и «CURLS:».
      const next = lines[index + 1];
      if (!line.endsWith(':') && next?.endsWith(':') && !REFUSAL.test(next)) {
        open(`${line} ${next}`);
        index += 1;
      } else {
        open(line);
      }
      continue;
    }

    if (addSets(exercise, line)) continue;

    if (REFUSAL.test(line)) {
      if (exercise.sets.length) issues.push({ code: 'skip-after-sets', detail: exercise.name });
      exercise.skipped = true;
      // «скип. Гантели:» — дальше идёт замена.
      const replacement = /(?:скип|skip)\.\s*(.+:)$/i.exec(line);
      if (replacement) open(replacement[1]!);
      else if (!/^(тоже |сегодня |седня |сори )?скип\.?$/i.test(line)) addNote(exercise, line);
      continue;
    }

    // Подход другого упражнения без своего заголовка: «махи 10кг*20».
    const named = /^([^\d:]{3,}?)\s+(\+?\d+(?:[.,]\d+)?\s*(?:кг|lbs?)\s*[*xх×].*)$/i.exec(line);
    if (named) addSets(open(named[1]!), named[2]!);
    else if (line.endsWith(':')) open(line);
    else addNote(exercise, line);
  }

  for (const exercise of exercises) {
    if (!exercise.sets.length) exercise.skipped = true;
    for (const set of exercise.sets) {
      if (exercise.skipped) set.done = false;
      else if (!set.done && set.reps === null)
        issues.push({
          code: 'no-reps',
          detail: `${exercise.name}: ${set.weight} ${set.unit}${set.note ? `, ${set.note}` : ''}`,
        });
    }
  }

  return exercises;
}

export function parseWorkoutPost(messageId: number, postedOn: string, text: string): ParsedWorkout {
  const [first, ...rest] = text.split('\n').map(cleanLine);
  const issues: Issue[] = [];
  const blocks: string[][] = [[]];
  for (const line of rest) {
    if (SEPARATOR.test(line)) blocks.push([]);
    else if (line) blocks.at(-1)!.push(line);
  }

  return {
    messageId,
    postedOn,
    ...readHeading(first!),
    exercises: blocks.flatMap((lines) => parseBlock(lines, issues)),
    sourceText: text,
    issues,
  };
}
