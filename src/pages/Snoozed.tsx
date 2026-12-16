import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { PriorityBadge } from '../components/PriorityBadge';
import { SourceChip, sourceRefText } from '../components/SourceChip';
import { btnOutline, card } from '../components/ui';
import { formatWhen } from '../data/clock';
import { useStore } from '../state/store';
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
          {rows.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-4 last:border-b-0">
              <div className="min-w-60 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={i.priority} />
                  <SourceChip source={i.source} text={sourceRefText(i)} />
                </div>
                <Link to={`/items/${i.id}`} className="flex min-h-11 items-center font-semibold text-text hover:text-link hover:underline">{i.title}</Link>
                <p className="text-[13px] text-muted">Returns {formatWhen(i.snoozedUntil!, state.now)}</p>
              </div>
              <button type="button" className={btnOutline} onClick={() => unsnooze(i.id)}>Unsnooze</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
