import { describe, expect, it } from 'vitest';
import { deriveItems } from '../derive';
import { buildSummary } from '../summary';
import { blockedPeople, glance, headline, needsAttention, topWorkToday, whatHappened } from '../dashboard';
import { ITEMS, PRE_SNOOZED_IDS } from '../../data/items';
import { tomorrowAt } from '../../data/clock';
import type { ItemOverride } from '../../types';

const now = new Date();
const base: Record<string, ItemOverride> = Object.fromEntries(PRE_SNOOZED_IDS.map((id) => [id, { snoozedUntil: tomorrowAt(9) }]));
const derive = (o: Record<string, ItemOverride> = {}) => deriveItems({ ...base, ...o }, now);

describe('buildSummary', () => {
  it('returns 3-5 lines, each citing valid item ids', () => {
    const items = derive();
    const valid = new Set(ITEMS.map((i) => i.id));
    const lines = buildSummary(items, now);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.length).toBeLessThanOrEqual(5);
    for (const l of lines) {
      expect(l.itemIds.length).toBeGreaterThan(0);
      expect(l.itemIds.every((id) => valid.has(id))).toBe(true);
    }
  });
  it('still has 3-5 cited lines when everything else is done or snoozed', () => {
    const done = Object.fromEntries(ITEMS.filter((i) => i.status !== 'done').map((i) => [i.id, { status: 'done' as const }]));
    const lines = buildSummary(derive(done), now);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.every((l) => l.itemIds.length > 0)).toBe(true);
  });
});

describe('items cleared in WorkRadar', () => {
  it('are never reported as the owner finishing the work in the summary', () => {
    const done = Object.fromEntries(ITEMS.filter((i) => i.status !== 'done').map((i) => [i.id, { status: 'done' as const }]));
    const items = derive(done);
    const lines = buildSummary(items, now);
    const cleared = new Set(items.filter((i) => i.markedDone).map((i) => i.id));
    expect(cleared.size).toBeGreaterThan(0);
    for (const l of lines) if (/finished|merged:/.test(l.text)) expect(l.itemIds.some((id) => cleared.has(id))).toBe(false);
  });
  it('source-done items are not marked as cleared here', () => {
    expect(derive().some((i) => i.markedDone)).toBe(false);
  });
});

describe('dashboard tiles (A7.1 accept)', () => {
  it('shows 2 urgent, 3 blocked people, and the expected top work', () => {
    const items = derive();
    expect(needsAttention(items).map((i) => i.id)).toEqual(['it-02', 'it-01']);
    expect(blockedPeople(items, now).map((b) => b.person.id)).toEqual(['rohan', 'sana', 'priya']);
    expect(topWorkToday(items).map((i) => i.id).sort()).toEqual(['it-06', 'it-07', 'it-08', 'it-19']);
  });
  it('marking PAY-482 done updates tiles and headline', () => {
    const items = derive({ 'it-01': { status: 'done', actedAt: now.toISOString() } });
    expect(needsAttention(items).map((i) => i.id)).toEqual(['it-02']);
    expect(blockedPeople(items, now).map((b) => b.person.id)).not.toContain('rohan');
    expect(whatHappened(items, now)[0].id).toBe('it-01');
    expect(whatHappened(items, now)[0].markedDone).toBe(true);
    expect(headline(1, 2).before).toMatch(/^1 urgent item and 2 blocked people need you/);
  });
  it('headline variants', () => {
    expect(headline(0, 2).before).toBe('Nothing urgent. 2 people are blocked.');
    expect(headline(0, 0).before).toBe('All clear. Nothing needs you right now.');
  });
});

describe('glance chart data', () => {
  it('priority counts add up to the open items and match the urgent tile', () => {
    const items = derive();
    const g = glance(items, now);
    const active = items.filter((i) => i.isActive).length;
    expect(g.total).toBe(active);
    expect(g.byPriority.reduce((a, x) => a + x.count, 0)).toBe(active);
    expect(g.byPriority[0].count).toBe(needsAttention(items).length);
    expect(g.ageing.reduce((a, x) => a + x.count, 0)).toBe(active);
  });
  it('blocked bars match the blocked people, sorted by count', () => {
    const items = derive();
    const g = glance(items, now);
    expect(g.blocked.map((x) => x.personId).sort()).toEqual(blockedPeople(items, now).map((b) => b.person.id).sort());
    for (let k = 1; k < g.blocked.length; k++) expect(g.blocked[k - 1].count).toBeGreaterThanOrEqual(g.blocked[k].count);
  });
  it('lists the items waiting on you, longest first, and drops them once done', () => {
    const items = derive();
    const w = glance(items, now).waiting;
    expect(w.length).toBe(items.filter((i) => i.isActive && i.signals.waitingOnManager).length);
    for (let k = 1; k < w.length; k++) expect(w[k - 1].hours).toBeGreaterThanOrEqual(w[k].hours);
    const after = glance(derive({ [w[0].id]: { status: 'done', actedAt: now.toISOString() } }), now).waiting;
    expect(after.some((x) => x.id === w[0].id)).toBe(false);
    expect(after).toHaveLength(w.length - 1);
  });
  it('the week has 7 days ending today, and done today counts what you just finished', () => {
    const before = glance(derive(), now);
    expect(before.week).toHaveLength(7);
    expect(before.week[6].today).toBe(true);
    const target = derive().find((i) => i.isActive)!;
    const after = glance(derive({ [target.id]: { status: 'done', actedAt: now.toISOString() } }), now);
    expect(after.doneToday).toBe(before.doneToday + 1);
    expect(after.totalToday).toBe(before.totalToday);
    expect(after.week[6].count).toBe(before.week[6].count + 1);
  });
  it('is all zeros when every item is done, with no division by zero', () => {
    const all = Object.fromEntries(ITEMS.map((i) => [i.id, { status: 'done' as const, actedAt: now.toISOString() }]));
    const g = glance(derive(all), now);
    expect(g.total).toBe(0);
    expect(g.blocked).toEqual([]);
    expect(g.doneToday).toBe(ITEMS.length);
    expect(g.doneToday).toBe(g.totalToday);
  });
  it('ageing buckets split at 1 and 3 days', () => {
    const g = glance(derive(), now);
    expect(g.ageing.map((x) => x.label)).toEqual(['Under 1 day', '1 to 3 days', 'Over 3 days']);
  });
});
