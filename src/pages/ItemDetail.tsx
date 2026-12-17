import { Fragment, useMemo } from 'react';
import { ExternalLink, RotateCcw, Sparkles } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { ActionBar } from '../components/ActionBar';
import { Avatar } from '../components/Avatar';
import { EmptyState } from '../components/EmptyState';
import { BlockedBadge, PriorityBadge } from '../components/PriorityBadge';
import { SOURCE_NAME, SourceChip, citeLabel, sourceRefText } from '../components/SourceChip';
import { StatusBadge } from '../components/StatusBadge';
import { btnOutline, card } from '../components/ui';
import { formatAge, formatDuration, formatTime } from '../data/clock';
import { doneAt } from '../logic/done';
import { person } from '../data/people';
import { useStore } from '../state/store';
import type { DerivedItem, TimelineEvent } from '../types';
import { usePageTitle } from './usePageTitle';

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function genericNext(i: DerivedItem): string {
  if (i.status === 'done' || i.priority === 'fyi') return 'No action needed.';
  if (i.source === 'github') return 'Review the PR and leave your decision.';
  if (i.signals.customerEscalation || i.source === 'email') return 'Reply to the customer, or ask the owner for an update first.';
  if (i.signals.asksQuestion) return `Decide on the request and reply to ${person(i.ownerId).name.split(' ')[0]}.`;
  return 'Check in with the owner if it stays open.';
}

function generatedContext(i: DerivedItem, byId: Map<string, DerivedItem>): string {
  const linked = i.linkedIds.map((id) => byId.get(id)?.title).filter(Boolean) as string[];
  const parts = [i.why.replace(/\.$/, '') + '.'];
  if (i.signals.blockedReason) parts.push(i.signals.blockedReason.replace(/\.$/, '') + '.');
  if (linked.length) parts.push(`Linked to ${linked.join('; ')}.`);
  return parts.join(' ');
}

export default function ItemDetail() {
  const { id } = useParams();
  const { allItems, state, reopen, undo } = useStore();
  const { now, lastAction } = state;
  const byId = useMemo(() => new Map(allItems.map((i) => [i.id, i])), [allItems]);
  const item = id ? byId.get(id) : undefined;
  usePageTitle(item ? item.ref : 'Item not found');

  if (!item) {
    return <EmptyState page title="This item doesn't exist or was removed" text="It may have been deleted in the source tool." actionLabel="Back to the priority feed" to="/feed" />;
  }

  const linked = item.linkedIds.map((l) => byId.get(l)).filter((x): x is DerivedItem => !!x);
  const isDone = item.status === 'done';
  const blocked = !isDone && (item.signals.blocked || item.status === 'blocked');
  const slaSource = item.signals.slaAt ? item : linked.find((l) => l.signals.slaAt);
  const slaTime = slaSource?.signals.slaAt ? formatTime(slaSource.signals.slaAt) : '';

  // Item's own timeline merged with the newest event from each linked item.
  const events: (TimelineEvent & { via?: string })[] = [
    ...item.timeline,
    ...linked.flatMap((l) => (l.timeline[0] ? [{ ...l.timeline[0], via: l.ref }] : [])),
  ];
  const seen = new Set<string>();
  const timeline = events
    .filter((e) => { const k = `${e.actorId}|${e.text}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const people = [...new Set([item.ownerId, item.reporterId, ...timeline.map((e) => e.actorId)].filter(Boolean) as string[])];

  const renderContext = (text: string) =>
    text.split(/(\[it-\d+\]|\{slaTime\})/).map((part, idx) => {
      const m = part.match(/^\[(it-\d+)\]$/);
      if (m) {
        const t = byId.get(m[1]);
        return t ? <SourceChip key={idx} source={t.source} text={citeLabel(t)} to={`/items/${t.id}`} /> : null;
      }
      if (part === '{slaTime}') return <strong key={idx}>{slaTime}</strong>;
      return <Fragment key={idx}>{part}</Fragment>;
    });

  const citedCount = new Set([...item.linkedIds, ...Array.from((item.aiContext ?? '').matchAll(/\[(it-\d+)\]/g), (m) => m[1])]).size;
  const tierLabel = { urgent: 'Urgent', today: 'Today', fyi: 'FYI' }[item.priority];
  const mine = lastAction?.id === item.id ? lastAction : null;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to="/feed" className="inline-flex min-h-11 items-center text-link hover:underline">Priority feed</Link> / <span>{item.ref}</span>
      </nav>

      <header className="mt-3">
        <div className="flex flex-wrap items-center gap-2">
          <PriorityBadge priority={item.priority} />
          <SourceChip source={item.source} text={sourceRefText(item)} />
          {blocked && <BlockedBadge text={`Blocked ${formatDuration(item.signals.blockedSince ?? item.updatedAt, now)}`} />}
          {!blocked && <StatusBadge item={item} />}
        </div>
        <h1 className="mt-3 text-[32px] font-bold leading-tight">{item.title}</h1>
        <p className="mt-2 max-w-3xl text-text2">{item.body}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {isDone ? (
            item.markedDone && (
              <button type="button" className={btnOutline} onClick={() => reopen(item.id)}>
                <RotateCcw size={16} aria-hidden /> Reopen
              </button>
            )
          ) : (
            <ActionBar item={item} />
          )}
          <a href={item.url} target="_blank" rel="noreferrer" className={`${btnOutline} no-underline`}>
            Open in {SOURCE_NAME[item.source]} <ExternalLink size={15} aria-hidden />
          </a>
        </div>
        {isDone && (
          <p className="mt-3 text-sm text-muted">
            Done {formatTime(doneAt(item))} · {formatAge(doneAt(item), now)} ago
            {item.markedDone
              ? '. You marked it done in WorkRadar; the source tool is unchanged. Reopen to bring it back to your feed.'
              : `. Finished in ${SOURCE_NAME[item.source]}. Reopen it there if more work is needed.`}
          </p>
        )}
        {mine && (
          <p role="status" className="mt-3 flex flex-wrap items-center gap-3 rounded-[10px] border border-[var(--ok-line)] bg-ok-bg px-4 py-2 text-sm text-ok">
            {mine.text}
            <button type="button" onClick={undo} className="min-h-11 font-semibold underline cursor-pointer">Undo</button>
          </p>
        )}
      </header>

      <section className="mt-6 rounded-[14px] border border-[var(--tint-line)] bg-tint p-5" aria-labelledby="ctx-h">
        <div className="flex items-center gap-2">
          <h2 id="ctx-h" className="text-[18px] font-semibold">Why this needs you</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-0.5 text-[13px] font-semibold text-link"><Sparkles size={13} aria-hidden /> AI context</span>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1.5 leading-relaxed">
          {renderContext(item.aiContext ?? generatedContext(item, byId))}
        </p>
        <p className="mt-3"><strong>Suggested next step:</strong> {lowerFirst(item.suggestedNext ?? genericNext(item)).replace(/^./, (c) => c.toUpperCase())}</p>
        <p className="mt-3 text-[13px] text-muted">{citedCount === 0 ? 'Generated from this item.' : `Generated from ${citedCount} linked item${citedCount === 1 ? '' : 's'}.`} Check sources before acting.</p>
      </section>

      <div className="mt-5 grid grid-cols-1 gap-5 min-[900px]:grid-cols-[1fr_340px]">
        <section className={`${card} p-5`} aria-labelledby="tl-h">
          <h2 id="tl-h" className="mb-4 text-[18px] font-semibold">Timeline across sources</h2>
          <ol className="space-y-4">
            {timeline.map((e, idx) => (
              <li key={idx} className="flex gap-3">
                <Avatar id={e.actorId} size={32} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                    <span>{formatTime(e.at)} · {formatAge(e.at, now)} ago</span>
                    <SourceChip source={e.source} />
                    {e.via && <span>via {e.via}</span>}
                  </div>
                  <p className="text-[15px]"><strong>{person(e.actorId).name}</strong> {e.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="space-y-5">
          <section className={`${card} p-5`} aria-labelledby="det-h">
            <h2 id="det-h" className="mb-3 text-[18px] font-semibold">Details</h2>
            <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
              <dt className="text-muted">Status</dt><dd>{item.sourceStatus}{blocked ? ' · Blocked' : item.status === 'done' ? ' · Done' : ''}</dd>
              <dt className="text-muted">Priority</dt><dd>{item.signals.sourcePriority ?? tierLabel}</dd>
              <dt className="text-muted">Owner</dt><dd>{person(item.ownerId).name}</dd>
              <dt className="text-muted">Reporter</dt><dd>{item.reporterId ? person(item.reporterId).name : '—'}</dd>
              <dt className="text-muted">Created</dt><dd>{formatAge(item.createdAt, now)} ago</dd>
              <dt className="text-muted">Last update</dt><dd>{formatAge(item.updatedAt, now)} ago</dd>
            </dl>
          </section>

          <section className={`${card} p-5`} aria-labelledby="lk-h">
            <h2 id="lk-h" className="mb-3 text-[18px] font-semibold">Linked items</h2>
            {linked.length === 0 ? <p className="text-sm text-muted">No linked items.</p> : (
              <ul>
                {linked.map((l) => (
                  <li key={l.id}>
                    <Link to={`/items/${l.id}`} className="block min-h-11 rounded-lg px-2 py-1.5 hover:bg-hover">
                      <span className="block font-medium text-text">{l.title}</span>
                      <span className="block text-[13px] text-muted">{sourceRefText(l)} · {l.status === 'done' ? 'Done' : l.sourceStatus || 'Open'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${card} p-5`} aria-labelledby="pp-h">
            <h2 id="pp-h" className="mb-3 text-[18px] font-semibold">People involved</h2>
            <ul className="flex flex-wrap gap-3">
              {people.map((p) => (
                <li key={p} className="flex items-center gap-2 text-sm"><Avatar id={p} size={32} /> {person(p).name}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
