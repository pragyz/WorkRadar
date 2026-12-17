import { useRef, useState } from 'react';
import { Link } from 'react-router';
import type { DerivedItem } from '../types';
import { formatAge } from '../data/clock';
import { person } from '../data/people';
import { ActionBar } from './ActionBar';
import { PriorityBadge } from './PriorityBadge';
import { SourceChip, sourceRefText } from './SourceChip';

export function ItemRow({ item }: { item: DerivedItem }) {
  const [leaving, setLeaving] = useState(false);
  // Ignore further clicks once the row starts fading out, so a double-click runs the action once.
  const busy = useRef(false);
  const leave = (fn: () => void) => {
    if (busy.current) return;
    busy.current = true;
    setLeaving(true);
    setTimeout(fn, 220);
  };
  return (
    <li aria-busy={leaving || undefined} className={`px-4 py-4 border-b border-line last:border-b-0 ${leaving ? 'wr-fade-out' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <PriorityBadge priority={item.priority} />
        <SourceChip source={item.source} text={sourceRefText(item)} />
        <span className="text-[13px] text-muted">{person(item.ownerId).name} · {formatAge(item.updatedAt)}</span>
      </div>
      <Link to={`/items/${item.id}`} className="mt-0.5 flex min-h-11 items-center text-[16px] font-semibold text-text hover:text-link hover:underline">
        {item.title}
      </Link>
      <p className="mt-1 text-[13px] text-muted">Why ranked: {item.why}</p>
      <div className="mt-3">
        <ActionBar item={item} leave={leave} disabled={leaving} />
      </div>
    </li>
  );
}
