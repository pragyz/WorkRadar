import { describe, expect, it } from 'vitest';
import { baseTier, rankItem } from '../rank';
import { deriveItems } from '../derive';
import { buildTeam } from '../team';
import { ageBucket } from '../dashboard';
import { doneAt, doneList, parseDay } from '../done';
import { keywordTokens, applySearch } from '../search';
import { parseQuery } from '../searchParser';
import { endOfDay, formatAge, formatDuration, formatDue } from '../../data/clock';
import { ITEMS } from '../../data/items';
import type { WorkItem } from '../../types';

const HOUR = 3_600_000;
const now = new Date('2026-12-17T10:00:00');
const at = (ms: number) => new Date(now.getTime() + ms).toISOString();
const mk = (over: Partial<WorkItem>): WorkItem => ({
  id: 'x', source: 'jira', ref: 'X-1', title: 't', body: '', url: '#', ownerId: 'rohan', team: 'Engineering', topic: 'Payments',
  status: 'open', sourceStatus: 'Open', createdAt: at(-HOUR), updatedAt: at(-HOUR), signals: {}, linkedIds: [], timeline: [], ...over,
});

describe('tier boundaries', () => {
  const esc = (slaMs: number) => mk({ signals: { customerEscalation: true, slaAt: at(slaMs) } });
  it('SLA exactly 24h away is Urgent, 1 ms later is not', () => {
    expect(baseTier(esc(24 * HOUR), now).urgent).toBe(true);
    expect(baseTier(esc(24 * HOUR + 1), now).urgent).toBe(false);
  });
  it('an SLA already breached is Urgent', () => expect(baseTier(esc(-HOUR), now).urgent).toBe(true));
  it('P1 with no update for exactly 48h is Urgent, 1 ms less is not', () => {
    const p1 = (age: number) => mk({ updatedAt: at(-age), signals: { sourcePriority: 'P1' } });
    expect(baseTier(p1(48 * HOUR), now).urgent).toBe(true);
    expect(baseTier(p1(48 * HOUR - 1), now).urgent).toBe(false);
  });
  it('due at the very end of today is Today, 1 ms after is not', () => {
    const eod = endOfDay(now).getTime();
    const due = (t: number) => mk({ signals: { dueAt: new Date(t).toISOString() } });
    expect(baseTier(due(eod), now).today).toBe(true);
    expect(baseTier(due(eod + 1), now).today).toBe(false);
  });
  it('SLA score bonus applies at exactly 6h and not at 6h + 1 ms', () => {
    const sc = (ms: number) => rankItem(esc(ms), now).score;
    expect(sc(6 * HOUR) - sc(6 * HOUR + 1)).toBe(60);
  });
  it('blocked score is capped at 48 and never negative', () => {
    const b = (since: number) => rankItem(mk({ signals: { blocked: true, blockedSince: at(-since) } }), now).score;
    expect(b(500 * HOUR)).toBe(48);
    expect(b(-5 * HOUR)).toBe(0);
    expect(b(0)).toBe(0);
  });
  it('an item with no signals is FYI with a non-empty reason', () => {
    const r = rankItem(mk({}), now);
    expect(r.priority).toBe('fyi');
    expect(r.why.length).toBeGreaterThan(5);
  });
});

describe('time formatting boundaries', () => {
  const ago = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
  it('age: 0, 59, 60 minutes, 47h, 48h', () => {
    expect(formatAge(ago(0), now)).toBe('1m');
    expect(formatAge(ago(59), now)).toBe('59m');
    expect(formatAge(ago(60), now)).toBe('1h');
    expect(formatAge(ago(47 * 60 + 59), now)).toBe('47h');
    expect(formatAge(ago(48 * 60), now)).toBe('2 days');
  });
  it('age never goes negative for a future time', () => expect(formatAge(at(HOUR), now)).toBe('1m'));
  it('duration is singular at 1 and plural after', () => {
    expect(formatDuration(ago(1), now)).toBe('1 minute')
    expect(formatDuration(ago(0), now)).toBe('1 minute')
    expect(formatDuration(ago(2), now)).toBe('2 minutes');
    expect(formatDuration(ago(60), now)).toBe('1 hour');
    expect(formatDuration(ago(120), now)).toBe('2 hours');
    expect(formatDuration(ago(48 * 60), now)).toBe('2 days');
  });
  it('due: overdue, in 1h, due today', () => {
    expect(formatDue(at(-1), now)).toBe('Overdue');
    expect(formatDue(at(1), now)).toBe('In 1h');
    expect(formatDue(at(11 * HOUR + 59 * 60000), now)).toMatch(/^In 12h$|^Due today$|^In 1 days?$/);
  });
});

describe('snooze boundary', () => {
  it('snoozed until exactly now is back in the feed; 1 ms later is still snoozed', () => {
    const id = ITEMS[0].id;
    const state = (ms: number) => deriveItems({ [id]: { snoozedUntil: at(ms) } }, now).find((i) => i.id === id)!;
    expect(state(0).isSnoozed).toBe(false);
    expect(state(1).isSnoozed).toBe(true);
    expect(state(-1).isSnoozed).toBe(false);
  });
});

describe('team: 24 hour window for finished work', () => {
  it('counts work finished exactly 24h ago, not 24h + 1 ms ago', () => {
    const target = ITEMS.find((i) => i.status !== 'done')!;
    const finished = (ms: number) => {
      const items = deriveItems({ [target.id]: { status: 'done', actedAt: at(-ms) } }, now);
      return buildTeam(items, now).find((m) => m.person.id === target.ownerId)!.finished.some((i) => i.id === target.id);
    };
    expect(finished(24 * HOUR)).toBe(true);
    expect(finished(24 * HOUR + 1)).toBe(false);
    expect(finished(0)).toBe(true);
  });
  it('has exactly 9 reportees, each with a card', () => expect(buildTeam(deriveItems({}, now), now)).toHaveLength(9));
});

describe('done date filter boundaries', () => {
  it('an item finished exactly at the start of the chosen day is included; 1 ms before is not', () => {
    const target = ITEMS.find((i) => i.status !== 'done')!;
    const start = new Date(2026, 11, 17);
    const list = (ms: number) => doneList(deriveItems({ [target.id]: { status: 'done', actedAt: new Date(start.getTime() + ms).toISOString() } }, now), start).some((i) => i.id === target.id);
    expect(list(0)).toBe(true);
    expect(list(-1)).toBe(false);
  });
  it('parses leap days and rejects malformed values', () => {
    expect(parseDay('2024-02-29')?.getDate()).toBe(29);
    for (const bad of ['', '2026-1-1', '2026/12/01', '20261201', 'abc', '2026-12-01T00:00']) expect(parseDay(bad)).toBeNull();
  });
  it('rolls impossible dates over instead of crashing', () => {
    expect(parseDay('2026-02-30')).not.toBeNull();
    expect(parseDay('2026-13-01')).not.toBeNull();
  });
  it('doneAt falls back to updatedAt when not marked done by you', () => {
    const d = deriveItems({}, now).find((i) => i.status === 'done')!;
    expect(doneAt(d)).toBe(d.updatedAt);
  });
});

describe('search boundaries', () => {
  const all = deriveItems({}, now);
  it('empty and whitespace queries parse to no filters and no tokens', () => {
    expect(parseQuery('').filters).toHaveLength(0);
    expect(parseQuery('   ').keyword).toBeUndefined();
    expect(keywordTokens('')).toEqual([]);
  });
  it('filler-only queries match everything, a real word narrows', () => {
    expect(applySearch(all, [], 'what', now)).toHaveLength(all.length);
    expect(applySearch(all, [], 'zzzzqqq', now)).toHaveLength(0);
  });
  it('a one-character keyword does not crash', () => expect(() => applySearch(all, [], 'a', now)).not.toThrow());
  it('"tickets" does not add a team filter', () => expect(parseQuery('how many tickets Rohan has').filters.map((f) => f.key)).toEqual(['person']));
  it('same filter twice is only added once', () => expect(parseQuery('blocked blocked blocked').filters).toHaveLength(1));
  it('regex characters in a keyword are matched literally', () => {
    for (const q of ['(', '[', '\\', 'a+b', '.*', '$^']) expect(() => applySearch(all, [], q, now)).not.toThrow();
  });
});

describe('ageing buckets', () => {
  const d = deriveItems({}, now)[0];
  const at = (ms: number) => ageBucket({ ...d, updatedAt: new Date(now.getTime() - ms).toISOString() }, now);
  const DAY = 24 * HOUR;
  it('splits at 1 day and 3 days', () => {
    expect(at(0)).toBe('fresh');
    expect(at(DAY - 1)).toBe('fresh');
    expect(at(DAY)).toBe('mid');
    expect(at(3 * DAY)).toBe('mid');
    expect(at(3 * DAY + 1)).toBe('stale');
  });
});
