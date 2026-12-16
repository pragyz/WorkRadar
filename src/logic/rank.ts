import type { Priority, RankedItem, WorkItem } from '../types';
import { endOfDay, formatDuration, formatTime, sameDay } from '../data/clock';
import { firstName } from '../data/people';

const HOUR = 3_600_000;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function joinNatural(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

function sentence(parts: string[], semi: boolean): string {
  const text = semi ? parts.join('; ') : joinNatural(parts);
  return `${cap(text)}.`;
}

/** Display name of an urgent item for "linked to the ..." phrases. */
const urgentName = (i: WorkItem) => (i.signals.customerEscalation ? `the ${i.ref} escalation` : i.ref);

export interface Tiering {
  urgent: boolean;
  today: boolean;
}

/** Tier checks that do not depend on other items. */
export function baseTier(item: WorkItem, now: Date): Tiering {
  const s = item.signals;
  const blocked = !!s.blocked || item.status === 'blocked';
  const slaSoon = !!(s.customerEscalation && s.slaAt && new Date(s.slaAt).getTime() - now.getTime() <= 24 * HOUR);
  const stale48 = now.getTime() - new Date(item.updatedAt).getTime() >= 48 * HOUR;
  const urgent = slaSoon || (s.sourcePriority === 'P1' && (blocked || stale48));
  const dueToday = !!(s.dueAt && new Date(s.dueAt).getTime() <= endOfDay(now).getTime());
  const today =
    !!s.waitingOnManager || (!!s.mentionsManager && !!s.asksQuestion) || dueToday || blocked || !!s.customerEscalation;
  return { urgent, today };
}

/**
 * Rank one item. `urgentById` holds the items already known to be Urgent, so links to them can be scored.
 * The first tier that matches wins: Urgent, then Today, then FYI.
 */
export function rankItem(item: WorkItem, now: Date, urgentById: Map<string, WorkItem> = new Map()): RankedItem {
  const s = item.signals;
  const owner = firstName(item.ownerId);

  if (item.status === 'done') {
    return { ...item, priority: 'fyi', score: 0, why: `${item.sourceStatus || 'Done'}; no action needed.` };
  }

  const blocked = !!s.blocked || item.status === 'blocked';
  const { urgent, today } = baseTier(item, now);
  const linkedUrgent = item.linkedIds.map((id) => urgentById.get(id)).filter((x): x is WorkItem => !!x);
  const linkedNoReply =
    linkedUrgent.length > 0 && !!s.noReplySince && now.getTime() - new Date(s.noReplySince).getTime() >= 24 * HOUR;
  const mentionQ = !!s.mentionsManager && !!s.asksQuestion;
  const dueToday = !!(s.dueAt && new Date(s.dueAt).getTime() <= endOfDay(now).getTime());

  // ---- tier
  const priority: Priority = urgent ? 'urgent' : today || linkedNoReply ? 'today' : 'fyi';

  // ---- score
  let score = 0;
  if (s.sourcePriority === 'P1') score += 30;
  if (s.sourcePriority === 'P2') score += 10;
  if (s.customerEscalation) score += 25;
  if (s.customerEscalation && s.slaAt) {
    const left = new Date(s.slaAt).getTime() - now.getTime();
    if (left <= 6 * HOUR) score += 60;
  }
  if (s.waitingOnManager) score += 20;
  if (blocked && s.blockedSince) {
    score += Math.min(48, Math.max(0, Math.floor((now.getTime() - new Date(s.blockedSince).getTime()) / HOUR)));
  }
  if (mentionQ) score += 10;
  if (dueToday) score += 10;
  if (linkedUrgent.length > 0) score += 5;

  // ---- why ranked
  const parts: string[] = [];
  let semi = false;

  if (urgent && s.customerEscalation && s.slaAt) {
    const when = sameDay(new Date(s.slaAt), now) ? ' today' : '';
    parts.push(`customer escalation with SLA breach at ${formatTime(s.slaAt)}${when}`);
    if (s.replies) parts.push(`${s.replies} replies with no resolution`);
    semi = true;
  } else if (urgent) {
    parts.push('P1');
    if (blocked && s.blockedSince) parts.push(`labelled Blocked for ${formatDuration(s.blockedSince, now)}`);
    else parts.push(`no update for ${formatDuration(item.updatedAt, now)}`);
    if (linkedUrgent[0]) parts.push(`linked to ${urgentName(linkedUrgent[0])}`);
  } else if (priority === 'today') {
    if (s.waitingOnManager && !mentionQ) {
      parts.push(
        item.source === 'github'
          ? `you are the last required reviewer; ${owner} cannot merge until you review`
          : `${owner} is waiting on your decision`,
      );
      semi = true;
    } else if (mentionQ) {
      parts.push('mentions you and asks for a decision');
      if (item.whyHint) parts.push(item.whyHint);
      semi = true;
    } else if (dueToday) {
      const st = s.subtasks;
      const open = st ? st.total - st.done : 0;
      parts.push(st && open > 0 ? `due today with ${open} of ${st.total} subtasks still open` : 'due today');
    } else if (linkedNoReply && !blocked && !s.customerEscalation) {
      parts.push(`unblocks ${linkedUrgent[0].ref}`);
      parts.push(`no reply${item.waitingOn ? ` from ${item.waitingOn}` : ''} for ${formatDuration(s.noReplySince!, now)}`);
      semi = true;
    } else {
      if (s.customerEscalation) parts.push('customer escalation');
      if (blocked && s.blockedSince) parts.push(`blocked for ${formatDuration(s.blockedSince, now)}`);
      if (linkedUrgent[0] && parts.length < 3) parts.push(`linked to ${urgentName(linkedUrgent[0])}`);
    }
  } else {
    // FYI
    if (item.sourceStatus === 'Shared with you') {
      parts.push('shared with you', 'no deadline');
      semi = true;
    } else if (s.mentionsManager) {
      parts.push('mentions you with no question', 'for your information');
      semi = true;
    } else if (linkedUrgent[0]) {
      parts.push(`related to ${linkedUrgent[0].ref}`, 'no action needed from you');
      semi = true;
    } else if (s.sourcePriority) {
      parts.push(`${s.sourcePriority} ticket with no blocker or deadline`);
    } else {
      parts.push('routine update', 'no action needed from you');
      semi = true;
    }
  }

  const why = sentence(parts.map((p, i) => (i === 0 ? p : lowerFirst(p))), semi);
  return { ...item, priority, score, why };
}

const TIER_ORDER: Record<Priority, number> = { urgent: 0, today: 1, fyi: 2 };

export const compareRanked = (a: RankedItem, b: RankedItem) =>
  TIER_ORDER[a.priority] - TIER_ORDER[b.priority] || b.score - a.score;

/** Rank every item (two passes so links to Urgent items can be scored) and sort by tier, then score. */
export function rankAll(items: WorkItem[], now: Date): RankedItem[] {
  const urgentById = new Map<string, WorkItem>();
  for (const it of items) {
    if (it.status !== 'done' && baseTier(it, now).urgent) urgentById.set(it.id, it);
  }
  return items.map((it) => rankItem(it, now, urgentById)).sort(compareRanked);
}
