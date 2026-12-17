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

const has = (q: string, re: RegExp) => re.test(q);

/** Parse a natural-language question into intent + filters (rule-based, no network). */
export function parseQuery(raw: string): ParsedQuery {
  const original = raw.trim();
  let q = ` ${original.toLowerCase().replace(/[?!.,;]+/g, ' ').replace(/\s+/g, ' ')} `;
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
  q = q.replace(/[’]/g, "'");
  if (notDoneRe.test(q)) { add('status', 'open'); q = q.replace(notDoneRe, ' '); }
  if (notBlockedRe.test(q)) { add('status', 'not_blocked'); q = q.replace(notBlockedRe, ' '); }

  if (has(q, /\b(blocked|stuck|blocker|blockers|waiting on)\b/)) add('status', 'blocked');
  if (has(q, /\b(done|finish|finished|closed|merged|shipped|completed)\b/)) add('status', 'done');
  if (has(q, /\bsnoozed\b/)) add('status', 'snoozed');
  if (has(q, /\b(urgent|critical|escalated|escalation|escalations)\b/)) add('priority', 'urgent');
  if (has(q, /\b(support|agents|queue)\b/)) add('team', 'Support');
  if (has(q, /\b(engineering|eng|backend|frontend|developers|engineers|qa)\b/)) add('team', 'Engineering');
  if (has(q, /\b(payments|refunds|refund|checkout|billing|upi)\b/)) add('topic', 'Payments');
  if (has(q, /(\brelease\b|\b4\.12\b)/)) add('topic', 'Release 4.12');
  if (has(q, /\bslack\b/)) add('source', 'slack');
  if (has(q, /\bjira\b/)) add('source', 'jira');
  if (has(q, /(\bgithub\b|\bprs?\b|\bpull requests?\b)/)) add('source', 'github');
  if (has(q, /\b(email|emails|mail|inbox)\b/)) add('source', 'email');

  if (has(q, /\blast week\b/)) add('when', 'last_week');
  else if (has(q, /\bthis week\b/)) add('when', 'this_week');
  else if (has(q, /\byesterday\b/)) add('when', 'yesterday');
  else if (has(q, /\btoday\b/)) add('when', 'today');

  for (const p of PEOPLE) {
    if (!p.isReport && p.id !== 'kabir') continue;
    const first = p.name.split(' ')[0].toLowerCase();
    if (has(q, new RegExp(`\\b${first}(?:'s|’s)?\\b`)) || has(q, new RegExp(`\\b${p.name.toLowerCase()}\\b`))) add('person', p.id);
  }

  const t = q.trim();
  let intent: Intent = 'list';
  if (/^who\b/.test(t)) intent = 'who';
  else if (/^how many\b/.test(t)) intent = 'count';
  else if (/^(what|which|any)\b/.test(t)) intent = 'what';

  return filters.length > 0 ? { intent, filters } : { intent, filters, keyword: original.replace(/[?]+$/, '').trim() || undefined };
}
