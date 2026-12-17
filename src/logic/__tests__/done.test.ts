import { describe, expect, it } from 'vitest';
import { deriveItems } from '../derive';
import { dayLabel, doneAt, doneList, groupByDay, parseDay, toDayValue } from '../done';
import { PRE_SNOOZED_IDS } from '../../data/items';
import { tomorrowAt } from '../../data/clock';
import type { ItemOverride } from '../../types';

const now = new Date();
const base: Record<string, ItemOverride> = Object.fromEntries(PRE_SNOOZED_IDS.map((id) => [id, { snoozedUntil: tomorrowAt(9) }]));
const items = (o: Record<string, ItemOverride> = {}) => deriveItems({ ...base, ...o }, now);

describe('done list', () => {
  it('lists the 7 items done in the source tools, newest first', () => {
    const l = doneList(items(), null);
    expect(l.map((i) => i.id).sort()).toEqual(['it-09', 'it-10', 'it-12', 'it-16', 'it-22', 'it-25', 'it-26']);
    expect(l[0].id).toBe('it-22');
  });
  it('puts an item you mark done at the top, flagged as reopenable', () => {
    const l = doneList(items({ 'it-01': { status: 'done', actedAt: new Date().toISOString() } }), null);
    expect(l[0].id).toBe('it-01');
    expect(l[0].markedDone).toBe(true);
    expect(l.filter((i) => i.markedDone)).toHaveLength(1);
  });
  it('reopening (removing the override) takes it off the list', () => {
    expect(doneList(items({ 'it-01': { status: undefined } }), null).some((i) => i.id === 'it-01')).toBe(false);
  });
  it('filters from a date: today keeps only today, a future date keeps nothing', () => {
    const all = doneList(items(), null);
    const today = doneList(items(), parseDay(toDayValue(now)));
    expect(today.every((i) => new Date(doneAt(i)).toDateString() === now.toDateString())).toBe(true);
    expect(today.length).toBeLessThanOrEqual(all.length);
    const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
    expect(doneList(items(), parseDay(toDayValue(tomorrow)))).toHaveLength(0);
    const weekAgo = new Date(now); weekAgo.setDate(weekAgo.getDate() - 7);
    expect(doneList(items(), parseDay(toDayValue(weekAgo)))).toHaveLength(all.length);
  });
  it('parses and rejects date input values', () => {
    expect(parseDay('2026-12-16')?.getDate()).toBe(16);
    expect(parseDay('nope')).toBeNull();
    expect(parseDay(null)).toBeNull();
  });
  it('groups by day with Today and Yesterday labels', () => {
    const groups = groupByDay(doneList(items(), null), now);
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(7);
    expect(new Set(groups.map((g) => g.key)).size).toBe(groups.length);
    expect(dayLabel(now, now)).toBe('Today');
    const y = new Date(now); y.setDate(y.getDate() - 1);
    expect(dayLabel(y, now)).toBe('Yesterday');
  });
});
