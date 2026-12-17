import type { DerivedItem } from '../types';
import { sameDay } from '../data/clock';

/** When an item was finished: the moment you marked it done, else its last update in the source tool. */
export const doneAt = (i: DerivedItem): string => i.actedAt && i.markedDone ? i.actedAt : i.updatedAt;

/** 'YYYY-MM-DD' (as a date input gives) -> local midnight, or null if invalid. */
export function parseDay(value: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export const toDayValue = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Done items finished on or after the start of `from` (all of them when there is no date), newest first. */
export function doneList(items: DerivedItem[], from: Date | null): DerivedItem[] {
  return items
    .filter((i) => i.status === 'done' && !i.sourceDown && (!from || new Date(doneAt(i)).getTime() >= from.getTime()))
    .sort((a, b) => new Date(doneAt(b)).getTime() - new Date(doneAt(a)).getTime());
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Today', 'Yesterday', 'Tue 15 Dec' */
export function dayLabel(d: Date, now: Date): string {
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (sameDay(d, now)) return 'Today';
  if (sameDay(d, y)) return 'Yesterday';
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export interface DayGroup {
  key: string;
  label: string;
  items: DerivedItem[];
}

export function groupByDay(list: DerivedItem[], now: Date): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const i of list) {
    const d = new Date(doneAt(i));
    const key = toDayValue(d);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(i);
    else groups.push({ key, label: dayLabel(d, now), items: [i] });
  }
  return groups;
}
