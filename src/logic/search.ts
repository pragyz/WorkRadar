import type { DerivedItem, Priority } from '../types';
import { endOfDay, sameDay } from '../data/clock';
import { firstName, person } from '../data/people';
import type { Filter, Intent } from './searchParser';

const DAY = 86_400_000;
const isBlocked = (i: DerivedItem) => i.status !== 'done' && (!!i.signals.blocked || i.status === 'blocked');

function matchesFilter(i: DerivedItem, f: Filter, now: Date): boolean {
  switch (f.key) {
    case 'status':
      if (f.value === 'blocked') return isBlocked(i);
      if (f.value === 'not_blocked') return i.status !== 'done' && !i.isSnoozed && !isBlocked(i);
      if (f.value === 'done') return i.status === 'done';
      if (f.value === 'snoozed') return i.isSnoozed;
      return i.status !== 'done' && !i.isSnoozed;
    case 'priority':
      return i.priority === (f.value as Priority);
    case 'team':
      return i.team === f.value;
    case 'topic':
      return i.topic === f.value;
    case 'source':
      return i.source === f.value;
    case 'person':
      return i.ownerId === f.value || i.reporterId === f.value || i.timeline.some((e) => e.actorId === f.value);
    case 'waiting':
      return i.status !== 'done' && !!i.signals.waitingOnManager;
    case 'when': {
      const t = new Date(i.updatedAt);
      if (f.value === 'today') return sameDay(t, now);
      if (f.value === 'yesterday') {
        const y = new Date(now);
        y.setDate(y.getDate() - 1);
        return sameDay(t, y);
      }
      const age = now.getTime() - t.getTime();
      if (f.value === 'this_week') return age <= 7 * DAY && t.getTime() <= endOfDay(now).getTime();
      if (f.value === 'last_week') return age > 7 * DAY && age <= 14 * DAY;
      return true;
    }
  }
}

const haystack = (i: DerivedItem) =>
  [i.title, i.ref, i.body, person(i.ownerId).name, i.reporterId ? person(i.reporterId).name : '', ...i.timeline.map((e) => person(e.actorId).name)]
    .join(' ')
    .toLowerCase();

const REF_LIKE = /^([a-z]+-\d+|#?\d{3,})$/i;

const STOPWORDS = new Set(['a', 'an', 'the', 'is', 'are', 'was', 'any', 'anything', 'about', 'from', 'for', 'of', 'on', 'in', 'to', 'show', 'me', 'find', 'what', 'which', 'who', 'do', 'does', 'we', 'have', 'has']);

/** The words of a keyword query that carry meaning (filler words removed; empty if there are none). */
export function keywordTokens(keyword: string): string[] {
  const all = keyword.trim().toLowerCase().replace(/[?!]+/g, '').split(/\s+/).filter(Boolean);
  return all.filter((t) => !STOPWORDS.has(t));
}

export function keywordMatches(i: DerivedItem, keyword: string): boolean {
  const k = keyword.trim().toLowerCase();
  if (!k) return true;
  if (REF_LIKE.test(k)) return i.ref.toLowerCase().includes(k) || i.title.toLowerCase().includes(k);
  const hay = haystack(i);
  const tokens = keywordTokens(k);
  // Only filler words ("the", "is"): matching them would return almost everything.
  if (tokens.length === 0) return false;
  return tokens.every((tok) => hay.includes(tok));
}

/** Chips that share a key are ORed ("support and engineering"); different keys are ANDed. */
export function matchesFilters(i: DerivedItem, filters: Filter[], now: Date): boolean {
  const byKey = new Map<string, Filter[]>();
  for (const f of filters) byKey.set(f.key, [...(byKey.get(f.key) ?? []), f]);
  return [...byKey.values()].every((group) => group.some((f) => matchesFilter(i, f, now)));
}

export function applySearch(items: DerivedItem[], filters: Filter[], keyword: string | undefined, now: Date): DerivedItem[] {
  const out = items.filter((i) => matchesFilters(i, filters, now) && (!keyword || keywordMatches(i, keyword)));
  const doneOnly = filters.some((f) => f.key === 'status' && f.value === 'done');
  if (doneOnly) out.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return out;
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** One-line answer for who/count/what questions. Returns null for keyword searches. */
export function answerLine(intent: Intent, results: DerivedItem[], hasFilters: boolean): string | null {
  if (!hasFilters) return null;
  if (results.length === 0) return null;
  const urgent = results.filter((r) => r.priority === 'urgent').length;
  const blocked = results.filter(isBlocked).length;
  if (intent === 'who') {
    const seen = new Map<string, DerivedItem>();
    for (const r of results) if (!seen.has(r.ownerId)) seen.set(r.ownerId, r);
    const parts = [...seen.values()].map((r) => {
      const reason = r.signals.blockedReason ?? r.sourceStatus;
      return `${firstName(r.ownerId)} (${lowerFirst(reason)}, ${r.ref})`;
    });
    return `${seen.size} ${seen.size === 1 ? 'person' : 'people'}: ${parts.join('; ')}.`;
  }
  const base = `${results.length} item${results.length === 1 ? '' : 's'}, ${urgent} urgent, ${blocked} blocked.`;
  if (intent === 'count') return base;
  if (intent === 'what') {
    const recent = [...results].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
    return `${base} Most recent: ${recent.title} (${recent.ref}).`;
  }
  return base;
}
