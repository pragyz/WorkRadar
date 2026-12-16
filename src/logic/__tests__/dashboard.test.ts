import { describe, expect, it } from 'vitest';
import { deriveItems } from '../derive';
import { buildSummary } from '../summary';
import { blockedPeople, headline, needsAttention, topWorkToday, whatHappened } from '../dashboard';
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
    expect(headline(1, 2).before).toMatch(/^1 urgent item and 2 blocked people need you/);
  });
  it('headline variants', () => {
    expect(headline(0, 2).before).toBe('Nothing urgent. 2 people are blocked.');
    expect(headline(0, 0).before).toBe('All clear. Nothing needs you right now.');
  });
});
