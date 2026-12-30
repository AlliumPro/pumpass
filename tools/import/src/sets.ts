import type { ParsedSet, Side, Unit } from './types.ts';

export type SetLine = {
  sets: ParsedSet[];
  /** Вес записан без единицы там, где она нужна. */
  assumedUnit: boolean;
};

const NUM = String.raw`\d+(?:\.\d+)?`;
const UNIT = String.raw`(?:кг(?:кг)?|kg|lbs|lb|bs)`;
/** Начало следующего подхода на той же строке: «…, 12кг*…» или «…+10кг*…». */
const NEXT_SEGMENT = new RegExp(String.raw`^\s*[,+]\s*(?=\+?${NUM}\s*${UNIT}\s*[*xх×])`, 'i');

const toNumber = (text: string) => Number(text.replace(',', '.'));
const toUnit = (text: string | undefined): Unit => (text && /bs|lb/i.test(text) ? 'lbs' : 'kg');

const emptySet = (patch: Partial<ParsedSet>): ParsedSet => ({
  weight: null,
  unit: 'kg',
  extraWeight: null,
  extraUnit: null,
  reps: null,
  durationSec: null,
  side: null,
  warmup: false,
  done: false,
  note: null,
  ...patch,
});

const timed = (seconds: number, note: string | null) =>
  emptySet({ durationSec: seconds, done: true, note });

const cleanNote = (text: string) =>
  text
    .replace(/^[\s,;.\-–—]+/, '')
    .replace(/[\s,;]+$/, '')
    .trim() || null;

type Reps = { reps: number; side: Side | null; raw: string | null };

/** Читает «10,10», «12R,10L», «40/20» и возвращает остаток строки. */
function readReps(text: string): { list: Reps[]; rest: string } {
  const token = new RegExp(
    String.raw`^\s*(${NUM})\s*([RL](?![a-zа-я]))?(?:\s*/\s*(${NUM})\s*([RL](?![a-zа-я]))?)?`,
    'i',
  );
  const list: Reps[] = [];
  let rest = text;

  for (;;) {
    const match = token.exec(rest);
    if (!match) break;
    const [whole, first, side, second] = match;
    list.push({
      reps: toNumber(first!),
      side: side ? (side.toUpperCase() === 'R' ? 'right' : 'left') : null,
      // Две цифры через дробь: в подход идёт первая, обе остаются в заметке.
      raw: second ? whole.trim() : null,
    });
    rest = rest.slice(whole.length);

    const comma = /^\s*,\s*(?=\d)/.exec(rest);
    if (!comma || NEXT_SEGMENT.test(rest)) break;
    rest = rest.slice(comma[0].length);
  }

  return { list, rest };
}

/** Веса перед знаком умножения: обычно один, изредка список «40,45» или «15-20-10». */
function readWeights(text: string): number[] {
  const [first, second, ...more] = text.split(/\s*[-,]\s*/);
  // «15,6кг» — это дробное число, а «40,45кг» — два веса.
  if (second && !more.length && !text.includes('-') && second.length === 1) {
    return [toNumber(`${first}.${second}`)];
  }
  return [first!, ...(second ? [second] : []), ...more].map(toNumber);
}

function parseSegments(line: string, warmup: boolean): SetLine | null {
  const sets: ParsedSet[] = [];
  let assumedUnit = false;
  let rest = line;

  for (;;) {
    const weightMatch = new RegExp(
      String.raw`^\+?\s*(${NUM}(?:\s*[-,]\s*${NUM})*)\s*(${UNIT})?(?![a-zа-я])`,
      'i',
    ).exec(rest);
    if (!weightMatch) break;
    const [whole, weightText, unitText] = weightMatch;
    const weights = readWeights(weightText!);
    const unit = toUnit(unitText);
    rest = rest.slice(whole.length);

    let extraWeight: number | null = null;
    let extraUnit: Unit | null = null;
    const extra = new RegExp(String.raw`^\s*\+\s*(${NUM})\s*(${UNIT})?(?=\s*[*xх×])`, 'i').exec(
      rest,
    );
    if (extra) {
      extraWeight = toNumber(extra[1]!);
      extraUnit = toUnit(extra[2]);
      assumedUnit ||= !extra[2];
      rest = rest.slice(extra[0].length);
    }

    const base = { unit, extraWeight, extraUnit, warmup };
    const separator = /^\s*(?:[*xх×]|[-–—](?=\s*\d))\s*/i.exec(rest);
    if (!separator) {
      // Есть вес, но нет повторов: «75кг не пошло».
      sets.push(emptySet({ ...base, weight: weights[0]!, note: cleanNote(rest) }));
      return { sets, assumedUnit };
    }

    const reps = readReps(rest.slice(separator[0].length));
    rest = reps.rest;

    let repeat = 1;
    let side: Side | null = null;
    for (;;) {
      const times = /^\s*[*xх×]\s*(\d+)/i.exec(rest);
      const each = /^(?:\s*each)+/i.exec(rest);
      const letter = /^\s*([rl])(?![a-zа-я])/i.exec(rest);
      if (times) repeat = Number(times[1]);
      else if (each) side = 'each';
      else if (letter) side = letter[1]!.toLowerCase() === 'r' ? 'right' : 'left';
      else break;
      rest = rest.slice((times ?? each ?? letter)![0].length);
    }

    const next = NEXT_SEGMENT.exec(rest);
    const note = next ? null : cleanNote(rest);
    const list = reps.list.length ? reps.list : [null];
    const count = Math.max(list.length, weights.length === list.length ? weights.length : 1);
    const segment: ParsedSet[] = [];
    for (let round = 0; round < repeat; round += 1) {
      for (let index = 0; index < count; index += 1) {
        const item = list[index] ?? null;
        segment.push(
          emptySet({
            ...base,
            weight: weights[index] ?? weights.at(-1)!,
            reps: item?.reps ?? null,
            side: item?.side ?? side,
            // Ноль повторов — это неудачная попытка, а не подход.
            done: (item?.reps ?? 0) > 0,
            note: item?.raw ?? null,
          }),
        );
      }
    }
    if (note) {
      const last = segment.at(-1)!;
      last.note = [last.note, note].filter(Boolean).join(' · ');
    }
    sets.push(...segment);

    if (!next) break;
    rest = rest.slice(next[0].length);
  }

  return sets.length ? { sets, assumedUnit } : null;
}

/** Разбирает строку с подходами; `null`, если это не она. */
export function parseSetLine(input: string): SetLine | null {
  let line = input.trim();
  let warmup = false;
  let prefix: string | null = null;

  const modifier = /^(разминочн\S*|разминка|сидя|стоя)\s+(?=[+-]?\s*\d)/i.exec(line);
  if (modifier) {
    if (modifier[1]!.toLowerCase().startsWith('разм')) warmup = true;
    else prefix = modifier[1]!;
    line = line.slice(modifier[0].length);
  }

  // Резиновая петля вместо веса: «-зелёная*12,10».
  const band = /^-\s*([а-яёa-z]+)\s*[*xх×]\s*/i.exec(line);
  if (band) {
    const { list } = readReps(line.slice(band[0].length));
    const sets = list.map((item) =>
      emptySet({ reps: item.reps, done: true, note: band[1]!.toLowerCase() }),
    );
    return sets.length ? { sets, assumedUnit: false } : null;
  }

  const minutes = /^(\d+)\s*мин(?:ут\S*)?\s*(.*)$/i.exec(line);
  if (minutes) {
    return {
      sets: [timed(Number(minutes[1]) * 60, cleanNote(minutes[2]!.replace(/^\//, '')))],
      assumedUnit: false,
    };
  }

  if (/^\d+\s*с(ек)?(?![а-я])(\s*,\s*\d+\s*с(ек)?)*\s*,?$/i.test(line)) {
    const sets = line.match(/\d+/g)!.map((value) => timed(Number(value), null));
    return { sets, assumedUnit: false };
  }

  // Только повторы, без веса: «4,4».
  if (/^\d+(\s*,\s*\d+)+\s*,?$/.test(line)) {
    const sets = line.match(/\d+/g)!.map((value) => emptySet({ reps: Number(value), done: true }));
    return { sets, assumedUnit: false };
  }

  if (!/^\+?\s*\d/.test(line)) return null;

  const parsed = parseSegments(line, warmup);
  if (parsed && prefix) {
    const first = parsed.sets[0]!;
    first.note = [prefix, first.note].filter(Boolean).join(' · ');
  }
  return parsed;
}
