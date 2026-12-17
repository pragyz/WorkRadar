import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { PriorityBadge } from '../components/PriorityBadge';
import { SourceChip, sourceRefText } from '../components/SourceChip';
import { btnOutline, card } from '../components/ui';
import { formatWhen } from '../data/clock';
import { useStore } from '../state/store';
import type { DerivedItem } from '../types';
import { usePageTitle } from './usePageTitle';

export default function Snoozed() {
  usePageTitle('Snoozed');
  const { items, state, unsnooze } = useStore();
  const rows = items.filter((i) => i.isSnoozed).sort((a, b) => a.snoozedUntil!.localeCompare(b.snoozedUntil!));
  return (
    <div>
      <h1 className="text-[32px] font-bold">Snoozed</h1>
      <p className="mt-1 mb-5 text-muted">Hidden from your feed until the time you chose.</p>
      {rows.length === 0 ? (
        <EmptyState title="Nothing snoozed." text="Items you snooze wait here until they return to your feed." actionLabel="Go to the feed" to="/feed" />
      ) : (
        <ul className={card}>
          {rows.map((i) => <SnoozedRow key={i.id} item={i} now={state.now} onUnsnooze={() => unsnooze(i.id)} />)}
        </ul>
      )}
    </div>
  );
}

/** One snoozed item. Fades out like feed rows and ignores clicks after the first, so a double-click
 *  cannot land on the next row's Unsnooze button. */
function SnoozedRow({ item: i, now, onUnsnooze }: { item: DerivedItem; now: Date; onUnsnooze: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const busy = useRef(false);
  const click = () => {
    if (busy.current) return;
    busy.current = true;
    setLeaving(true);
    setTimeout(onUnsnooze, 220);
  };
  return (
    <li aria-busy={leaving || undefined} className={`flex flex-wrap items-center gap-3 border-b border-line px-4 py-4 last:border-b-0 ${leaving ? 'wr-fade-out' : ''}`}>
      <div className="min-w-60 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <PriorityBadge priority={i.priority} />
          <SourceChip source={i.source} text={sourceRefText(i)} />
        </div>
        <Link to={`/items/${i.id}`} className="flex min-h-11 items-center font-semibold text-text hover:text-link hover:underline">{i.title}</Link>
        <p className="text-[13px] text-muted">Returns {formatWhen(i.snoozedUntil!, now)}</p>
      </div>
      <button type="button" disabled={leaving} className={`${btnOutline} disabled:opacity-60`} onClick={click}>Unsnooze</button>
    </li>
  );
}
