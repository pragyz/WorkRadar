import type { DerivedItem, SummaryLine } from '../types';
import { formatDuration, formatTime, sameDay } from '../data/clock';
import { firstName } from '../data/people';

const DAY = 86_400_000;

/** Items updated in the last 24 hours. */
export const updatedLast24h = (items: DerivedItem[], now: Date) =>
  items.filter((i) => now.getTime() - new Date(i.updatedAt).getTime() <= DAY);

/**
 * Rule-based daily summary. Every line cites at least one source item;
 * a line without a source item is never returned (the PRD's trust rule).
 */
export function buildSummary(items: DerivedItem[], now: Date = new Date()): SummaryLine[] {
  const active = items.filter((i) => i.isActive);
  const lines: SummaryLine[] = [];

  // 1. Customer escalation with an SLA coming up
  const esc = active.find(
    (i) => i.signals.customerEscalation && i.signals.slaAt && new Date(i.signals.slaAt).getTime() - now.getTime() <= DAY,
  );
  if (esc) {
    const day = sameDay(new Date(esc.signals.slaAt!), now) ? 'today' : 'tomorrow';
    lines.push({
      text: `${esc.ref} escalation, ${esc.gist ?? 'an issue'}: SLA breaches ${formatTime(esc.signals.slaAt!)} ${day}.`,
      itemIds: [esc.id],
    });
  }

  // 2. Top blocked P1
  const p1 = active.find((i) => i.signals.sourcePriority === 'P1' && (i.signals.blocked || i.status === 'blocked'));
  if (p1) {
    const reason = (p1.signals.blockedReason ?? '').replace(/^needs\s+/i, 'needs ');
    const since = p1.signals.blockedSince ?? p1.updatedAt;
    const ids = [p1.id, ...p1.linkedIds.filter((id) => items.find((x) => x.id === id && x.isActive && x.source === 'slack'))];
    lines.push({
      text: `${firstName(p1.ownerId)} blocked ${formatDuration(since, now)}${reason ? `: ${reason.charAt(0).toLowerCase()}${reason.slice(1)}` : ''}.`,
      itemIds: ids.slice(0, 2),
    });
  }

  // 3. Waiting on your review
  const review = active.find((i) => i.source === 'github' && i.signals.waitingOnManager);
  if (review) {
    const since = review.signals.blockedSince ?? review.updatedAt;
    lines.push({
      text: `Your review is last on ${review.gist ?? review.title} (${formatDuration(since, now)}).`,
      itemIds: [review.id],
    });
  }

  // 4. Decision asked of you
  const ask = active.find((i) => i.signals.mentionsManager && i.signals.asksQuestion);
  if (ask) {
    lines.push({
      text: `${firstName(ask.ownerId)} needs your decision: ${ask.gist ? ask.gist.split(';')[0] : ask.title.replace(/^[A-Z][a-z]+:\s+/, '')}.`,
      itemIds: [ask.id],
    });
  }

  // 5. Due today plus progress
  const due = active.find((i) => i.signals.dueAt && i.signals.subtasks && sameDay(new Date(i.signals.dueAt), now));
  if (due) {
    const st = due.signals.subtasks!;
    const merged = items.filter(
      (i) => i.source === 'github' && i.status === 'done' && /merged/i.test(i.sourceStatus) && now.getTime() - new Date(i.updatedAt).getTime() <= DAY,
    );
    lines.push({
      text: `${due.topic} due today: ${st.total - st.done} of ${st.total} items open, ${merged.length} PR${merged.length === 1 ? '' : 's'} merged.`,
      itemIds: [due.id, ...merged.map((m) => m.id)].slice(0, 4),
    });
  }

  // Fill with the most recent finished work when fewer than 3 lines qualify.
  if (lines.length < 3) {
    const recentDone = items
      // Only work finished in the source tools. Items you cleared in WorkRadar are still open there,
      // so "Priya finished: ..." would state something that did not happen.
      .filter((i) => i.status === 'done' && !i.sourceDown && !i.markedDone)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    for (const d of recentDone) {
      if (lines.length >= 3) break;
      const verb = /merged/i.test(d.sourceStatus) ? 'merged' : 'finished';
      lines.push({ text: `${firstName(d.ownerId)} ${verb}: ${d.title.replace(/\.$/, '')}.`, itemIds: [d.id] });
    }
  }

  return lines.filter((l) => l.itemIds.length > 0).slice(0, 5);
}
