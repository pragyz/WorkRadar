import { PEOPLE } from '../data/people';

export type FilterKey = 'status' | 'priority' | 'team' | 'topic' | 'source' | 'person' | 'when' | 'waiting';
export interface Filter {
  key: FilterKey;
  value: string;
  label: string;
}
export type Intent = 'who' | 'what' | 'count' | 'list';
export interface ParsedQuery {
  intent: Intent;
  filters: Filter[];
  keyword?: string;
}

export const FILTER_LABELS: Record<FilterKey, string> = {
  status: 'Status',
  priority: 'Priority',
  team: 'Team',
  topic: 'Topic',
  source: 'Source',
  person: 'Person',
  when: 'When',
  waiting: 'Waiting',
};

const PERSON_OPTIONS = PEOPLE.filter((p) => p.isReport || p.id === 'kabir').map((p) => ({
  value: p.id,
  label: p.name.split(' ')[0],
}));

/** The values a chip can be switched to. */
export const FILTER_OPTIONS: Record<FilterKey, { value: string; label: string }[]> = {
  status: [
    { value: 'blocked', label: 'Blocked' },
    { value: 'not_blocked', label: 'Not blocked' },
    { value: 'done', label: 'Done' },
    { value: 'snoozed', label: 'Snoozed' },
    { value: 'open', label: 'Open' },
  ],
  priority: [
    { value: 'urgent', label: 'Urgent' },
    { value: 'today', label: 'Today' },
    { value: 'fyi', label: 'FYI' },
  ],
  team: [
    { value: 'Support', label: 'Support' },
    { value: 'Engineering', label: 'Engineering' },
  ],
  topic: [
    { value: 'Payments', label: 'Payments' },
    { value: 'Release 4.12', label: 'Release 4.12' },
    { value: 'Support queue', label: 'Support queue' },
    { value: 'Checkout app', label: 'Checkout app' },
    { value: 'Team admin', label: 'Team admin' },
  ],
  source: [
    { value: 'slack', label: 'Slack' },
    { value: 'jira', label: 'Jira' },
    { value: 'github', label: 'GitHub' },
    { value: 'email', label: 'Email' },
  ],
  person: PERSON_OPTIONS,
  when: [
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: 'this_week', label: 'This week' },
    { value: 'last_week', label: 'Last week' },
  ],
  waiting: [{ value: 'me', label: 'On you' }],
};

export function makeFilter(key: FilterKey, value: string): Filter {
  const opt = FILTER_OPTIONS[key].find((o) => o.value === value);
  return { key, value, label: `${FILTER_LABELS[key]}: ${opt?.label ?? value}` };
}

/** Question words and filler that never make a useful keyword on their own. */
const FILLER = new Set(
  (`a an the is are was were be been being am do does did doing have has had having
  any anything anyone anybody some someone something every everyone everything all
  about from for of on in to at by with into over under up out off as and or but nor so if than then
  show me find list get give tell see check look let need needs needed want please
  what what's whats which who who's whos whose whom how many much why when where there here
  i my mine we our us you your yours they them their it its this that these those he she his her
  can could should would will shall may might must still yet just also only now new latest recent recently lately
  item items thing things stuff work works working task tasks ticket tickets issue issues team teams people person anybody
  status update updates happening happened going on open opened right currently today's`)
    .split(/\s+/)
    .filter(Boolean),
);

/** Parse a natural-language question into intent + filters (rule-based, no network). */
export function parseQuery(raw: string): ParsedQuery {
  const original = raw.trim();
  let q = ` ${original.toLowerCase().replace(/[’]/g, "'").replace(/[?!.,;]+/g, ' ').replace(/\s+/g, ' ')} `;
  const norm = q;
  const filters: Filter[] = [];
  const add = (key: FilterKey, value: string) => {
    if (!filters.some((f) => f.key === key && f.value === value)) filters.push(makeFilter(key, value));
  };

  // "Waiting on me" phrases are checked first and removed so "waiting on" does not mean Blocked.
  const waitingRe = /\b(my review|waiting on me|waiting on my|need me|needs me|my approval)\b/g;
  if (waitingRe.test(q)) {
    add('waiting', 'me');
    q = q.replace(waitingRe, ' ');
  }

  // Negated status words ("not done", "isn't blocked", "without blockers") flip the meaning,
  // so they are handled first and removed before the plain status words are checked.
  const NEG = String.raw`(?:not|isn't|isnt|aren't|arent|wasn't|weren't|without|no)\s+(?:yet\s+|been\s+|be\s+)?`;
  const notDoneRe = new RegExp(`\\b${NEG}(?:done|finished|closed|merged|shipped|completed)\\b|\\b(?:unfinished|undone|incomplete)\\b`, 'g');
  const notBlockedRe = new RegExp(`\\b${NEG}(?:blocked|stuck|blockers?)\\b|\\bunblocked\\b`, 'g');
  if (notDoneRe.test(q)) { add('status', 'open'); q = q.replace(notDoneRe, ' '); }
  if (notBlockedRe.test(q)) { add('status', 'not_blocked'); q = q.replace(notBlockedRe, ' '); }

  // Each matched phrase is removed from q, so whatever is left over can be kept as a keyword.
  const take = (re: RegExp) => {
    const g = new RegExp(re.source, 'g');
    if (!g.test(q)) return false;
    q = q.replace(g, ' ');
    return true;
  };

  if (take(/\b(blocked|stuck|blocker|blockers|waiting on)\b/)) add('status', 'blocked');
  if (take(/\b(done|finish|finished|closed|merged|shipped|completed)\b/)) add('status', 'done');
  if (take(/\bsnoozed\b/)) add('status', 'snoozed');
  if (take(/\b(urgent|critical|escalated|escalation|escalations)\b/)) add('priority', 'urgent');
  if (take(/\b(support|agents|queue)\b/)) add('team', 'Support');
  if (take(/\b(engineering|eng|backend|frontend|developers|engineers|qa)\b/)) add('team', 'Engineering');
  if (take(/\b(payments|payment|refunds|refund|checkout|billing|upi)\b/)) add('topic', 'Payments');
  if (take(/(\brelease\b|\b4[. ]?12\b)/)) add('topic', 'Release 4.12');
  if (take(/\bslack\b/)) add('source', 'slack');
  if (take(/\bjira\b/)) add('source', 'jira');
  if (take(/(\bgithub\b|\bprs?\b|\bpull requests?\b)/)) add('source', 'github');
  if (take(/\b(email|emails|mail|inbox)\b/)) add('source', 'email');

  if (take(/\blast week\b/)) add('when', 'last_week');
  else if (take(/\bthis week\b/)) add('when', 'this_week');
  else if (take(/\byesterday\b/)) add('when', 'yesterday');
  else if (take(/\btoday\b/)) add('when', 'today');

  for (const p of PEOPLE) {
    if (!p.isReport && p.id !== 'kabir') continue;
    const first = p.name.split(' ')[0].toLowerCase();
    if (take(new RegExp(`\\b${p.name.toLowerCase()}(?:'s)?\\b`)) || take(new RegExp(`\\b${first}(?:'s)?\\b`))) add('person', p.id);
  }

  const t = norm.trim();
  let intent: Intent = 'list';
  if (/^who\b/.test(t)) intent = 'who';
  else if (/^how many\b/.test(t)) intent = 'count';
  else if (/^(what|which|any)\b/.test(t)) intent = 'what';

  // Words the chips did not use ("acme" in "emails from acme") stay as a keyword next to the chips.
  const leftover = q
    .split(/\s+/)
    .map((w) => w.replace(/'s$/, '').replace(/^[^\p{L}\p{N}#]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((w) => w.length > 1 && !FILLER.has(w));
  if (filters.length > 0) return { intent, filters, keyword: leftover.length ? leftover.join(' ') : undefined };
  return { intent, filters, keyword: original.replace(/[?]+$/, '').trim() || undefined };
}

/** Words the parser understands, used to fix typos ("blokced" → "blocked"). */
const VOCAB = [
  'blocked', 'stuck', 'blocker', 'blockers', 'done', 'finished', 'closed', 'merged', 'shipped', 'completed', 'snoozed',
  'urgent', 'critical', 'escalated', 'escalation', 'escalations', 'support', 'agents', 'tickets', 'queue',
  'engineering', 'backend', 'frontend', 'developers', 'engineers', 'payments', 'refunds', 'refund', 'checkout',
  'billing', 'release', 'slack', 'jira', 'github', 'email', 'emails', 'inbox', 'review', 'approval', 'waiting',
  'yesterday', 'today', 'week', 'last', 'this', 'who', 'what', 'which', 'many',
  ...PEOPLE.filter((p) => p.isReport || p.id === 'kabir').map((p) => p.name.split(' ')[0].toLowerCase()),
];
const SPELLED: Record<string, string> = { whos: 'who is', whats: "what's", wats: "what's", hw: 'how' };

/** Edit distance counting a swap of two neighbouring letters as one edit. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * "Did you mean" for a question that found nothing: fixes small typos against the words the parser
 * understands. Returns null unless the corrected question turns into at least one filter chip.
 */
export function suggestCorrection(raw: string): string | null {
  let changed = false;
  const words = raw.trim().toLowerCase().replace(/[?!.,;]+/g, ' ').split(/\s+/).filter(Boolean).map((w) => {
    if (SPELLED[w]) { changed = true; return SPELLED[w]; }
    if (w.length < 4 || VOCAB.includes(w) || FILLER.has(w)) return w;
    const max = w.length >= 6 ? 2 : 1;
    let best: string | null = null;
    let bestD = max + 1;
    for (const v of VOCAB) {
      const dd = distance(w, v);
      if (dd < bestD) { best = v; bestD = dd; }
    }
    if (best) { changed = true; return best; }
    return w;
  });
  if (!changed) return null;
  const fixed = words.join(' ');
  return parseQuery(fixed).filters.length > 0 ? fixed : null;
}
