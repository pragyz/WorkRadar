export const NOW = new Date();
export const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
export const hoursFromNow = (h: number) => new Date(NOW.getTime() + h * 3_600_000).toISOString();
export const todayAt = (hh: number, mm = 0) => {
  const d = new Date(NOW);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
};

const pad = (n: number) => String(n).padStart(2, '0');
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function endOfDay(d: Date): Date {
  const e = new Date(d);
  e.setHours(23, 59, 59, 999);
  return e;
}

/** '12:00' */
export function formatTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** '40m', '26h', '2 days' */
export function formatAge(iso: string, now: Date = new Date()): string {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)} days`;
}

/** '45 minutes', '26 hours', '2 days' (for sentences) */
export function formatDuration(iso: string, now: Date = new Date()): string {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return Math.max(1, mins) === 1 ? '1 minute' : `${mins} minutes`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return hours === 1 ? '1 hour' : `${hours} hours`;
  return `${Math.floor(hours / 24)} days`;
}

/** 'Overdue', 'In 3h', 'Due today', 'In 3 days' */
export function formatDue(iso: string, now: Date = new Date()): string {
  const diffH = (new Date(iso).getTime() - now.getTime()) / 3_600_000;
  if (diffH < 0) return 'Overdue';
  if (diffH < 12) return `In ${Math.max(1, Math.round(diffH))}h`;
  if (sameDay(new Date(iso), now)) return 'Due today';
  return `In ${Math.round(diffH / 24)} days`;
}

/** 'today 14:10', 'tomorrow 09:00', 'Monday 09:00' */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const t = formatTime(d);
  if (sameDay(d, now)) return `today ${t}`;
  if (sameDay(d, tomorrow)) return `tomorrow ${t}`;
  return `${DAYS[d.getDay()]} ${t}`;
}

/** 'Tuesday, 16 December' */
export function formatDateLong(d: Date): string {
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function tomorrowAt(hh: number, from: Date = NOW): string {
  const d = new Date(from);
  d.setDate(d.getDate() + 1);
  d.setHours(hh, 0, 0, 0);
  return d.toISOString();
}

export function nextMondayAt(hh: number, from: Date = NOW): string {
  const d = new Date(from);
  const add = ((8 - d.getDay()) % 7) || 7;
  d.setDate(d.getDate() + add);
  d.setHours(hh, 0, 0, 0);
  return d.toISOString();
}
