import { ar } from '@/i18n/ar';

/** The day in Egypt, wherever the phone thinks it is. */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
}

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

/** The date itself, for plans and ranges. */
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

const time = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Africa/Cairo',
});

/** A moment of the past, with its day unless that is today. */
export function momentName(at: number): string {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(at);
  return date === today() ? time.format(at) : `${dayName(date)}، ${time.format(at)}`;
}

const monthOnly = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function monthName(date: string): string {
  return monthOnly.format(new Date(`${date}T12:00:00Z`));
}
