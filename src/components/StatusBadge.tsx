import type { DerivedItem } from '../types';

export function StatusBadge({ item }: { item: DerivedItem }) {
  let label = 'Open';
  let cls = 'bg-chip text-text2';
  if (item.status === 'done') { label = 'Done'; cls = 'bg-ok-bg text-ok'; }
  else if (item.isSnoozed) label = 'Snoozed';
  else if (item.status === 'blocked' || item.signals.blocked) { label = 'Blocked'; cls = 'bg-blocked-bg text-blocked'; }
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${cls}`}>{label}</span>;
}
