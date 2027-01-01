import { ar } from '@/i18n/ar';

const inEgypt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' });

/** The day in Egypt, wherever the phone thinks it is. */
export const dayOf = (moment: number) => inEgypt.format(moment);

export const today = () => dayOf(Date.now());

export function addDays(date: string, days: number): string {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

const long = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
const longWithYear = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function fullDate(date: string): string {
  const day = new Date(`${date}T12:00:00Z`);
  return date.slice(0, 4) === today().slice(0, 4) ? long.format(day) : longWithYear.format(day);
}

/** As one speaks of what has happened: today, yesterday, or the date. */
export function dayName(date: string): string {
  const now = today();
  if (date === now) return ar.common.today;
  if (date === addDays(now, -1)) return ar.common.yesterday;
  return fullDate(date);
}

const monthOnly = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function monthName(month: string): string {
  return monthOnly.format(new Date(`${month}-01T12:00:00Z`));
}

export const monthOf = (date: string) => date.slice(0, 7);

export function addMonths(month: string, count: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7);
}
