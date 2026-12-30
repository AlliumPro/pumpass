import type { WorkoutSet } from '@pumpass/shared';

// Дата тренировки — это день без часового пояса, поэтому и читается как UTC.
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(date));

export const dayOfMonth = (date: string) => format(date, { day: 'numeric' });
export const weekday = (date: string) => format(date, { weekday: 'short' });
export const monthLabel = (date: string) => format(date, { month: 'long', year: 'numeric' });
export const longDate = (date: string) =>
  format(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** Соседние записи одного месяца под общим заголовком; порядок списка сохраняется. */
export function groupByMonth<T extends { date: string }>(items: T[]) {
  const groups: { month: string; items: T[] }[] = [];
  for (const item of items) {
    const month = monthLabel(item.date);
    if (groups.at(-1)?.month !== month) groups.push({ month, items: [] });
    groups.at(-1)!.items.push(item);
  }
  return groups;
}

export function formatWeight({ weight, unit, extraWeight, extraUnit }: WorkoutSet): string | null {
  const parts = [
    weight === null ? null : `${weight} ${unit}`,
    extraWeight === null ? null : `${extraWeight} ${extraUnit}`,
  ].filter(Boolean);
  return parts.length ? parts.join(' + ') : null;
}

export function formatAmount({ reps, durationSec }: WorkoutSet): string {
  if (durationSec !== null) {
    return durationSec >= 60 && durationSec % 60 === 0
      ? `${durationSec / 60} min`
      : `${durationSec} s`;
  }
  return reps === null ? '—' : String(reps);
}

/** Сегодняшний день там, где находится телефон. */
export function today(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const shortDate = (date: string) =>
  format(date, { day: 'numeric', month: 'short', year: '2-digit' });
export const monthShort = (month: string) => format(`${month}-01`, { month: 'short' });

/** Килограммы без лишних знаков: 62.5, 215. */
export const kilos = (value: number) => `${Math.round(value * 10) / 10} kg`;

/** Объём: до тонны в килограммах, дальше в тоннах. */
export function tonnage(volumeKg: number): string {
  if (volumeKg < 1000) return `${Math.round(volumeKg)} kg`;
  const tonnes = volumeKg / 1000;
  return `${tonnes >= 100 ? Math.round(tonnes) : Math.round(tonnes * 10) / 10} t`;
}
