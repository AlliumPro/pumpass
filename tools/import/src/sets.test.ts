import { describe, expect, it } from 'vitest';
import { parseSetLine } from './sets.ts';

/** Коротко: «вес единица x повторы», чтобы таблица примеров читалась. */
const short = (line: string) =>
  parseSetLine(line)?.sets.map((set) =>
    [
      set.weight ?? '-',
      set.extraWeight === null ? '' : `+${set.extraWeight}${set.extraUnit}`,
      set.unit === 'lbs' ? 'lbs' : '',
      'x',
      set.reps ?? '-',
    ].join(''),
  );

describe('parseSetLine', () => {
  it.each([
    ['50кг*10', ['50x10']],
    ['50кг*10,9', ['50x10', '50x9']],
    ['50кг*10,', ['50x10']],
    ['100lbs*8', ['100lbsx8']],
    ['13bs*10', ['13lbsx10']],
    ['+10кг*12,12', ['10x12', '10x12']],
    ['0*15,15', ['0x15', '0x15']],
    ['12.5кг*9.75', ['12.5x9.75']],
    ['15,6кг*10,10', ['15.6x10', '15.6x10']],
    ['40,45кг*30,30', ['40x30', '45x30']],
    ['15-20-10кг*12,10,8', ['15x12', '20x10', '10x8']],
    ['30кг - 12,10', ['30x12', '30x10']],
    ['20кг - 12*3', ['20x12', '20x12', '20x12']],
    ['16кг*10*2', ['16x10', '16x10']],
    ['30lbs+2кг*10', ['30+2kglbsx10']],
    ['70lbs*5+60lbs*3', ['70lbsx5', '60lbsx3']],
    ['12кг*30 r, 12кг*10+10кг*20 l', ['12x30', '12x10', '10x20']],
    ['55кг*7/8', ['55x7']],
    ['4,4', ['-x4', '-x4']],
    ['90кг*8, 6 full stack', ['90x8', '90x6']],
  ])('reads %s', (line, expected) => {
    expect(short(line)).toEqual(expected);
  });

  it('keeps sides', () => {
    expect(parseSetLine('14кг*12R,10L')!.sets.map((set) => set.side)).toEqual(['right', 'left']);
    const each = parseSetLine('8кг*40 each *2')!.sets;
    expect(each.map((set) => set.side)).toEqual(['each', 'each']);
  });

  it('keeps the comment on the last set, numbers inside it included', () => {
    const { sets } = parseSetLine('40кг*8,8 PR, а мог бы +1 кг')!;

    expect(sets.map((set) => set.note)).toEqual([null, 'PR, а мог бы +1 кг']);
  });

  it('keeps both numbers of a fraction in the note', () => {
    expect(parseSetLine('7кг*40/25')!.sets[0]).toMatchObject({ reps: 40, note: '40/25' });
  });

  it('reads time instead of repetitions', () => {
    expect(parseSetLine('40мин / 4000 шагов')!.sets[0]).toMatchObject({
      durationSec: 2400,
      note: '4000 шагов',
      done: true,
    });
    expect(parseSetLine('30с,45с')!.sets.map((set) => set.durationSec)).toEqual([30, 45]);
  });

  it('does not count a weight without repetitions', () => {
    expect(parseSetLine('75кг не пошло')!.sets[0]).toMatchObject({
      weight: 75,
      reps: null,
      done: false,
      note: 'не пошло',
    });
    expect(parseSetLine('45кг*')!.sets[0]).toMatchObject({ weight: 45, done: false });
  });

  it('does not count zero repetitions', () => {
    expect(parseSetLine('65кг*0')!.sets[0]).toMatchObject({ reps: 0, done: false });
  });

  it('marks warm-up sets and resistance bands', () => {
    expect(parseSetLine('разминочные 40кг*8')!.sets[0]).toMatchObject({ warmup: true });
    expect(parseSetLine('-зеленая*12,10')!.sets[0]).toMatchObject({
      weight: null,
      reps: 12,
      note: 'зеленая',
    });
  });

  it('reports an extra weight written without a unit', () => {
    expect(parseSetLine('30lbs+3*8')).toMatchObject({ assumedUnit: true });
  });

  it.each(['SQUAT:', 'скип', 'устал', 'тут ручка 7 весит'])('leaves "%s" alone', (line) => {
    expect(parseSetLine(line)).toBeNull();
  });
});
