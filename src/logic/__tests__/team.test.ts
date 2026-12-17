import { describe, expect, it } from 'vitest';
import { deriveItems } from '../derive';
import { buildTeam } from '../team';
import { ITEMS, PRE_SNOOZED_IDS } from '../../data/items';
import { tomorrowAt } from '../../data/clock';
import type { ItemOverride } from '../../types';

const now = new Date();
const base: Record<string, ItemOverride> = Object.fromEntries(PRE_SNOOZED_IDS.map((id) => [id, { snoozedUntil: tomorrowAt(9) }]));
const team = (o: Record<string, ItemOverride> = {}) => buildTeam(deriveItems({ ...base, ...o }, now), now);
const status = (t: ReturnType<typeof team>, id: string) => t.find((m) => m.person.id === id)!.status;

describe('team view', () => {
  it('has one card per reportee (9), and none for Pragya, Kabir or customers', () => {
    const t = team();
    expect(t).toHaveLength(9);
    expect(t.map((m) => m.person.id)).not.toEqual(expect.arrayContaining(['pragya', 'kabir', 'acme']));
  });
  it('flags the blocked people and those waiting on the manager', () => {
    const t = team();
    expect(['rohan', 'sana', 'priya'].map((id) => status(t, id))).toEqual(['blocked', 'blocked', 'blocked']);
    expect(['neha', 'farhan'].map((id) => status(t, id))).toEqual(['needs_you', 'needs_you']);
    expect(['vikram', 'arjun', 'divya', 'meera'].map((id) => status(t, id))).toEqual(['working', 'working', 'working', 'working']);
  });
  it('orders by attention (blocked, needs you, working), then by name', () => {
    const t = team();
    expect(t.slice(0, 3).map((m) => m.person.id)).toEqual(['priya', 'rohan', 'sana']);
    expect(t.slice(3, 5).map((m) => m.person.id)).toEqual(['farhan', 'neha']);
  });
  it('explains a blocker in the summary', () => {
    const rohan = team().find((m) => m.person.id === 'rohan')!;
    expect(rohan.summary).toContain('refunds-db');
    expect(rohan.summary).toContain('PAY-482');
    expect(rohan.summary).not.toMatch(/\(.*\(/);
  });
  it('does not repeat the speaker name in a waiting-on-you summary', () => {
    expect(team().find((m) => m.person.id === 'neha')!.summary).toBe('Waiting on you: can we pull one Tier-1 agent into the queue this afternoon?');
  });
  it('follows Assign: reassigned work moves to the new owner', () => {
    const t = team({ 'it-01': { ownerId: 'vikram' } });
    expect(status(t, 'rohan')).toBe('working');
    expect(status(t, 'vikram')).toBe('blocked');
  });
  it('shows everyone as having nothing open once all work is done', () => {
    const done = Object.fromEntries(ITEMS.map((i) => [i.id, { status: 'done' as const }]));
    const t = team(done);
    expect(t.every((m) => m.status === 'clear' && m.open.length === 0)).toBe(true);
  });
});
