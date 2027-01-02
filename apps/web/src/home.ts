import { counts, setKg, type Log } from '@pumpass/shared';

const DAY = 86_400_000;
const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Понедельник той недели, в которую попадает день. */
const monday = (date: string) => {
  const time = toTime(date);
  return time - ((new Date(time).getUTCDay() + 6) % 7) * DAY;
};

/** Семь дней текущей недели, с понедельника. */
export const weekDays = (today: string) =>
  Array.from({ length: 7 }, (_, index) => toDate(monday(today) + index * DAY));

/**
 * Сколько недель подряд была хотя бы одна тренировка. Текущая пустая неделя серию не обрывает:
 * она ещё не кончилась.
 */
export function weekStreak(dates: string[], today: string): number {
  const weeks = new Set(dates.map(monday));
  let week = monday(today);
  if (!weeks.has(week)) week -= 7 * DAY;
  let streak = 0;
  for (; weeks.has(week); week -= 7 * DAY) streak += 1;
  return streak;
}

/** Тренировки и поднятый объём за последние `days` дней, считая сегодняшний. */
export function recentTotals(log: Log, today: string, days = 30) {
  const from = toDate(toTime(today) - (days - 1) * DAY);
  const recent = log.filter((workout) => workout.date >= from && workout.date <= today);
  const volumeKg = recent
    .flatMap((workout) => workout.exercises.flatMap((entry) => entry.sets))
    .filter(counts)
    .reduce((sum, set) => sum + (setKg(set) ?? 0) * set.reps!, 0);
  return { workouts: recent.length, volumeKg };
}

export function greeting(hour: number): string {
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}
