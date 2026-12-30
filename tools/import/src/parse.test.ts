import { describe, expect, it } from 'vitest';
import { parseExport, parseMeasurementValues } from './parse.ts';
import { parseWorkoutPost } from './post.ts';

// Все записи здесь выдуманы: настоящий экспорт в репозиторий не попадает.
const post = `01.02.2030 Бодрый Push day (3 x 8-10):

BENCH PRESS:

40кг*10
45кг*8,8

——————————————————

CABLE FLY:

скип
20lbs*12

——————————————————

MACHINE
CURLS:

15кг*10

——————————————————

TRICEP PUSHDOWN:

скип. Гантели:
10кг*12

——————————————————

FOREARMS:

в следующий раз`;

describe('parseWorkoutPost', () => {
  const workout = parseWorkoutPost(5, '2030-02-01', post);

  it('reads the date, the type and the title', () => {
    expect(workout).toMatchObject({ date: '2030-02-01', type: 'push', title: 'Бодрый' });
  });

  it('accepts a short year and leaves an unnamed type open', () => {
    expect(parseWorkoutPost(1, '2030-03-05', '5.3.30 РУКИ')).toMatchObject({
      date: '2030-03-05',
      type: null,
      title: 'РУКИ',
    });
  });

  it('splits exercises, including two-line names and replacements', () => {
    expect(workout.exercises.map((exercise) => [exercise.name, exercise.skipped])).toEqual([
      ['BENCH PRESS', false],
      ['CABLE FLY', true],
      ['MACHINE CURLS', false],
      ['TRICEP PUSHDOWN', true],
      ['Гантели', false],
      ['FOREARMS', true],
    ]);
  });

  it('never counts numbers left under a skipped exercise', () => {
    const skipped = workout.exercises[1]!;

    expect(skipped.sets).toHaveLength(1);
    expect(skipped.sets.every((set) => !set.done)).toBe(true);
    expect(workout.exercises[0]!.sets.every((set) => set.done)).toBe(true);
  });
});

describe('parseMeasurementValues', () => {
  it('reads paired and single fields and ignores empty ones', () => {
    const text = 'ЗАМЕРЫ:\nБИЦЕПС R 30.5\nБИЦЕПС L 30\nТАЛИЯ 70\nИКРА R\nСПИНА -\nПЛЕЧО 100';

    expect(parseMeasurementValues(text)).toEqual({
      bicepsRight: 30.5,
      bicepsLeft: 30,
      waist: 70,
      shoulders: 100,
    });
  });

  it('knows labels from the private dictionary', () => {
    expect(parseMeasurementValues('БАНКА 30', { банка: 'bicepsRight' })).toEqual({
      bicepsRight: 30,
    });
  });
});

describe('parseExport', () => {
  const message = (id: number, date: string, text: string, extra: object = {}) => ({
    id,
    type: 'message',
    date: `${date}T10:00:00`,
    text,
    ...extra,
  });
  const day = (date: string, reps: number) =>
    [`${date} Leg day`, 'A:', `10кг*${reps}`, '———', 'B:', '20кг*8', '———', 'C:', '30кг*8'].join(
      '\n',
    );

  it('marks copies and odd dates', () => {
    const { workouts } = parseExport({
      messages: [
        message(1, '2030-01-02', day('02.01.2030', 8)),
        message(2, '2030-01-04', day('04.01.2030', 8)),
        message(3, '2030-01-20', day('01.01.2030', 9)),
      ],
    });
    const codes = workouts.map((workout) => workout.issues.map((issue) => issue.code));

    expect(codes).toEqual([[], ['duplicate'], ['date-order', 'date-mismatch']]);
  });

  it('gives posts moved in bulk the date of the workout before them', () => {
    const bulk = Array.from({ length: 6 }, (_, index) =>
      message(index + 1, '2030-06-01', day(`0${index + 1}.01.2030`, index + 1)),
    );
    const { workouts, photos, measurements } = parseExport({
      messages: [
        ...bulk,
        message(7, '2030-06-01', 'ЗАМЕРЫ:\nТАЛИЯ 70'),
        message(8, '2030-06-02', 'подпись', { photo: 'photos/a.jpg' }),
      ],
    });

    expect(workouts.flatMap((workout) => workout.issues)).toEqual([]);
    expect(measurements[0]).toMatchObject({ date: '2030-01-06', dateApproximate: true });
    expect(photos[0]).toMatchObject({
      takenOn: '2030-06-02',
      dateApproximate: false,
      note: 'подпись',
    });
  });
});
