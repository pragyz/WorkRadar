import { describe, expect, it } from 'vitest';
import { deriveItems } from '../derive';
import { buildSummary } from '../summary';
import { parseQuery, suggestCorrection } from '../searchParser';
import { applySearch, answerLine } from '../search';
import { PRE_SNOOZED_IDS } from '../../data/items';
import { tomorrowAt } from '../../data/clock';

const now = new Date();
const snoozed = Object.fromEntries(PRE_SNOOZED_IDS.map((id) => [id, { snoozedUntil: tomorrowAt(9) }]));
const items = () => deriveItems(snoozed, now);
const byRef = (ref: string) => items().find((i) => i.ref === ref)!;

describe('ranking', () => {
  it('has exactly 2 urgent items, Acme first', () => {
    const urgent = items().filter((i) => i.isActive && i.priority === 'urgent');
    expect(urgent.map((i) => i.id)).toEqual(['it-02', 'it-01']);
  });
  it('has 6 today items', () => {
    expect(items().filter((i) => i.isActive && i.priority === 'today')).toHaveLength(6);
  });
  it('writes the expected why lines', () => {
    expect(items().find((i) => i.id === 'it-02')!.why).toMatch(/^Customer escalation with SLA breach at \d\d:\d\d( today)?; 4 replies with no resolution\.$/);
    expect(byRef('PAY-482').why).toBe('P1, labelled Blocked for 2 days, and linked to the Acme Corp escalation.');
    expect(byRef('PR #1287').why).toBe('You are the last required reviewer; Sana cannot merge until you review.');
    expect(byRef('PAY-475').why).toBe('Due today with 2 of 6 subtasks still open.');
    expect(items().find((i) => i.id === 'it-07')!.why).toBe('Mentions you and asks for a decision; queue is at 46, double the usual.');
    expect(items().find((i) => i.id === 'it-03')!.why).toBe('Unblocks PAY-482; no reply from Infra for 2 days.');
    expect(items().find((i) => i.id === 'it-11')!.why).toBe('Shared with you; no deadline.');
  });
  it('puts the hero items in the expected tiers', () => {
    const tier = (id: string) => items().find((i) => i.id === id)!.priority;
    expect(['it-02', 'it-01'].map(tier)).toEqual(['urgent', 'urgent']);
    expect(['it-06', 'it-07', 'it-08', 'it-03'].map(tier)).toEqual(['today', 'today', 'today', 'today']);
    expect(tier('it-11')).toBe('fyi');
  });
  it('gives every item a why line', () => {
    expect(items().every((i) => i.why.length > 0)).toBe(true);
  });
});

describe('summary', () => {
  it('has 3-5 lines and every line cites an item', () => {
    const lines = buildSummary(items(), now);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.length).toBeLessThanOrEqual(5);
    expect(lines.every((l) => l.itemIds.length > 0)).toBe(true);
  });
  it('drops the escalation line once Acme is done', () => {
    const lines = buildSummary(deriveItems({ ...snoozed, 'it-02': { status: 'done' } }, now), now);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.some((l) => l.itemIds.includes('it-02'))).toBe(false);
  });
});

describe('search parser', () => {
  const keys = (q: string) => parseQuery(q).filters.map((f) => `${f.key}:${f.value}`);
  it('parses "Who is blocked on payments?"', () => {
    const p = parseQuery('Who is blocked on payments?');
    expect(p.intent).toBe('who');
    expect(keys('Who is blocked on payments?')).toEqual(['status:blocked', 'topic:Payments']);
  });
  it('parses urgent support this week', () => {
    expect(keys('how many tickets Rohan has')).toEqual(['person:rohan']);
    expect(keys('Urgent items from support this week')).toEqual(['priority:urgent', 'team:Support', 'when:this_week']);
  });
  it('treats "waiting on my review" as Waiting, not Blocked', () => {
    expect(keys('PRs waiting on my review')).toEqual(['waiting:me', 'source:github']);
  });
  it('parses finished this week', () => {
    expect(keys('What did the team finish this week?')).toEqual(['status:done', 'when:this_week']);
  });
  it('understands "not" before a status word', () => {
    expect(keys("what's not done")).toEqual(['status:open']);
    expect(keys('What’s not done?')).toEqual(['status:open']);
    expect(keys('items that are not blocked')).toEqual(['status:not_blocked']);
    expect(keys("payments work that isn't finished")).toEqual(['status:open', 'topic:Payments']);
    expect(keys('who is blocked')).toEqual(['status:blocked']);
  });
  it('keeps words the chips did not use as a keyword', () => {
    expect(parseQuery('emails from acme')).toMatchObject({ keyword: 'acme' });
    expect(keys('emails from acme')).toEqual(['source:email']);
    expect(parseQuery('Who is blocked on payments?').keyword).toBeUndefined();
    expect(parseQuery('What did the team finish this week?').keyword).toBeUndefined();
    expect(parseQuery('show me jira tickets for release 4.12').keyword).toBeUndefined();
  });
  it('suggests a fix for typos', () => {
    expect(suggestCorrection('whos blokced')).toBe('who is blocked');
    expect(suggestCorrection('urgnet paymnets')).toBe('urgent payments');
    expect(suggestCorrection('acme')).toBeNull();
    expect(suggestCorrection('PAY-999')).toBeNull();
  });
  it('falls back to a keyword', () => {
    expect(parseQuery('PAY-482').keyword).toBe('PAY-482');
    expect(parseQuery("Rohan's").filters[0].value).toBe('rohan');
  });
});

describe('search results', () => {
  const run = (q: string) => {
    const p = parseQuery(q);
    return applySearch(items(), p.filters, p.keyword, now);
  };
  it('finds the blocked payments items and names three people', () => {
    const r = run('Who is blocked on payments?');
    expect(r.map((i) => i.ref).sort()).toEqual(['PAY-482', 'PR #1287', 'Zenith Ltd']);
    const a = answerLine('who', r, true)!;
    expect(a).toContain('Rohan');
    expect(a).toContain('Sana');
    expect(a).toContain('Priya');
  });
  it('finds PR #1287 for review requests', () => {
    expect(run('PRs waiting on my review').map((i) => i.ref)).toEqual(['PR #1287']);
  });
  it('finds Acme for urgent support items', () => {
    expect(run('Urgent items from support this week').map((i) => i.id)).toContain('it-02');
  });
  it('ORs two values of the same filter', () => {
    const both = run('support and engineering blocked');
    expect(both.length).toBeGreaterThan(0);
    const teams = new Set(both.map((i) => i.team));
    expect(teams).toEqual(new Set(['Support', 'Engineering']));
    expect(run('jira github').length).toBe(run('jira').length + run('github').length);
  });
  it('"emails from acme" returns only the Acme emails', () => {
    const r = run('emails from acme');
    expect(r.length).toBeGreaterThan(0);
    expect(r.length).toBeLessThan(run('emails').length);
    expect(r.every((i) => i.source === 'email' && /acme/i.test(`${i.title} ${i.ref} ${i.body}`))).toBe(true);
  });
  it('matches a ref and returns nothing for an unknown one', () => {
    expect(run('PAY-482').map((i) => i.ref)).toContain('PAY-482');
    expect(run('PAY-999')).toHaveLength(0);
  });
});

describe('search: remaining A7.5 accept examples', () => {
  const run = (q: string) => {
    const p = parseQuery(q);
    return { p, r: applySearch(items(), p.filters, p.keyword, now) };
  };
  it('"What did the team finish this week?" returns the done and merged items', () => {
    const { p, r } = run('What did the team finish this week?');
    expect(p.intent).toBe('what');
    expect(p.filters.map((f) => f.label)).toEqual(['Status: Done', 'When: This week']);
    expect(r.every((i) => i.status === 'done')).toBe(true);
    expect(r.map((i) => i.id)).toEqual(expect.arrayContaining(['it-09', 'it-22', 'it-26', 'it-12', 'it-25']));
    expect(answerLine('what', r, true)).toMatch(/^\d+ items?, 0 urgent, 0 blocked\. Most recent: /);
  });
  it('"Who is blocked on payments?" chips are Status: Blocked and Topic: Payments', () => {
    expect(parseQuery('Who is blocked on payments?').filters.map((f) => f.label)).toEqual(['Status: Blocked', 'Topic: Payments']);
  });
  it('removing the Topic chip widens the results', () => {
    const p = parseQuery('Who is blocked on payments?');
    const narrow = applySearch(items(), p.filters, undefined, now);
    const wide = applySearch(items(), p.filters.filter((f) => f.key !== 'topic'), undefined, now);
    expect(wide.length).toBeGreaterThanOrEqual(narrow.length);
    expect(wide.map((i) => i.id)).toEqual(expect.arrayContaining(narrow.map((i) => i.id)));
  });
  it('"PAY-482" is a keyword search; "PAY-999" has no results', () => {
    expect(parseQuery('PAY-482')).toMatchObject({ filters: [], keyword: 'PAY-482' });
    expect(run('PAY-482').r.map((i) => i.ref)).toContain('PAY-482');
    expect(run('PAY-999').r).toHaveLength(0);
    expect(run('#1287').r.map((i) => i.ref)).toEqual(['PR #1287']);
  });
  it('ignores filler words in keyword searches', () => {
    expect(run('the').r).toHaveLength(0);
    expect(run('is').r).toHaveLength(0);
    expect(run('Anything from Acme?').r.map((i) => i.ref)).toContain('Acme Corp');
  });
  it('detects intents', () => {
    expect(parseQuery('How many urgent items?').intent).toBe('count');
    expect(parseQuery('which PRs are open').intent).toBe('what');
    expect(parseQuery('blocked payments').intent).toBe('list');
  });
  it('matches possessive names', () => {
    expect(run("Rohan's work").r.length).toBeGreaterThan(0);
    expect(parseQuery("Rohan's work").filters.map((f) => f.key)).toContain('person');
  });
});
