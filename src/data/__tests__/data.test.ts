import { describe, expect, it } from 'vitest';
import { ITEMS, PRE_SNOOZED_IDS } from '../items';
import { PEOPLE, PEOPLE_BY_ID } from '../people';

describe('mock data', () => {
  it('has 30 items with unique ids', () => {
    expect(ITEMS).toHaveLength(30);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(30);
  });
  it('has 17 people: 1 manager, 9 reportees', () => {
    expect(PEOPLE).toHaveLength(17);
    expect(PEOPLE.filter((p) => p.isReport)).toHaveLength(9);
    expect(PEOPLE.filter((p) => p.isManager).map((p) => p.id)).toEqual(['pragya']);
  });
  it('every linkedId, ownerId, reporterId and timeline actor exists', () => {
    const ids = new Set(ITEMS.map((i) => i.id));
    for (const i of ITEMS) {
      expect(PEOPLE_BY_ID[i.ownerId], `${i.id} owner`).toBeDefined();
      if (i.reporterId) expect(PEOPLE_BY_ID[i.reporterId], `${i.id} reporter`).toBeDefined();
      for (const l of i.linkedIds) expect(ids.has(l), `${i.id} -> ${l}`).toBe(true);
      for (const e of i.timeline) expect(PEOPLE_BY_ID[e.actorId], `${i.id} actor`).toBeDefined();
    }
  });
  it('every item has a timeline, newest first', () => {
    for (const i of ITEMS) {
      expect(i.timeline.length, i.id).toBeGreaterThanOrEqual(1);
      expect(i.timeline.length, i.id).toBeLessThanOrEqual(5);
      const times = i.timeline.map((e) => new Date(e.at).getTime());
      expect(times, i.id).toEqual([...times].sort((a, b) => b - a));
    }
  });
  it('hero items carry hand-written context', () => {
    for (const id of ['it-01', 'it-02', 'it-06', 'it-07']) {
      const it = ITEMS.find((i) => i.id === id)!;
      expect(it.aiContext && it.suggestedNext, id).toBeTruthy();
    }
  });
  it('pre-snoozes three items', () => {
    expect(PRE_SNOOZED_IDS).toEqual(['it-18', 'it-20', 'it-29']);
  });
});
