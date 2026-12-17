import { Link, useSearchParams } from 'react-router';
import { Avatar } from '../components/Avatar';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { PriorityBadge } from '../components/PriorityBadge';
import { SourceChip, citeLabel } from '../components/SourceChip';
import { card } from '../components/ui';
import { buildTeam, STATUS_LABEL, type TeamMember, type TeamStatus } from '../logic/team';
import { useStore } from '../state/store';
import { usePageTitle } from './usePageTitle';

const BADGE: Record<TeamStatus, string> = {
  blocked: 'bg-blocked-bg text-blocked',
  needs_you: 'bg-today-bg text-today',
  working: 'bg-chip text-text2',
  clear: 'bg-ok-bg text-ok',
};
const FILTERS: { key: 'all' | TeamStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'blocked', label: 'Blocked' },
  { key: 'needs_you', label: 'Needs you' },
  { key: 'working', label: 'Working' },
  { key: 'clear', label: 'Nothing open' },
];

function MemberCard({ m }: { m: TeamMember }) {
  const shown = m.open.slice(0, 3);
  const more = m.open.length - shown.length;
  const first = m.person.name.split(' ')[0];
  return (
    <li className={`${card} flex flex-col p-5 ${m.status === 'blocked' ? 'border-warn-line' : ''}`}>
      <div className="flex items-start gap-3">
        <Avatar id={m.person.id} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-semibold leading-tight">{m.person.name}</h2>
          <p className="text-[13px] text-muted">{m.person.role}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${BADGE[m.status]}`}>{STATUS_LABEL[m.status]}</span>
      </div>

      <p className="mt-3 line-clamp-3 text-[15px] leading-snug text-text2">{m.summary}</p>

      <p className="mt-3 text-[13px] font-semibold text-muted">
        {m.open.length} open item{m.open.length === 1 ? '' : 's'}
      </p>
      {shown.length > 0 && (
        <ul className="mt-1">
          {shown.map((i) => (
            <li key={i.id}>
              <Link to={`/items/${i.id}`} className="flex min-h-11 items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-hover">
                <PriorityBadge priority={i.priority} />
                <span className="min-w-0 flex-1 line-clamp-2 text-sm leading-snug text-text">{i.title}</span>
                <SourceChip source={i.source} text={citeLabel(i)} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-4 pt-2">
        {more > 0 && (
          <Link to={`/search?q=${encodeURIComponent(first)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-link hover:underline">
            View all {m.open.length}
          </Link>
        )}
        {m.finished.length > 0 && m.open.length > 0 && (
          <span className="text-[13px] text-muted">{m.finished.length} finished in the last 24 hours</span>
        )}
      </div>
    </li>
  );
}

export default function Team() {
  usePageTitle('Team');
  const { items, state } = useStore();
  const [params, setParams] = useSearchParams();
  const team = buildTeam(items, state.now);
  const filter = (FILTERS.find((f) => f.key === params.get('show'))?.key ?? 'all') as 'all' | TeamStatus;
  const count = (k: 'all' | TeamStatus) => (k === 'all' ? team.length : team.filter((m) => m.status === k).length);
  const attention = count('blocked') + count('needs_you');
  const visible = team.filter((m) => filter === 'all' || m.status === filter);

  return (
    <div>
      <ErrorBanner />
      <p className="text-[13px] text-muted">Platform · {team.length} reportees</p>
      <h1 className="mt-1 text-[32px] font-bold leading-tight">Your team right now</h1>
      <p className="mt-1 text-muted">
        {attention === 0 ? 'Nobody is blocked and nobody is waiting on you.' : `${attention} of ${team.length} need something from you or are blocked.`} People are ordered by who needs attention, not by output.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter team">
        {FILTERS.map((f) => (
          <button
            key={f.key} type="button" role="tab" aria-selected={filter === f.key}
            onClick={() => { const p = new URLSearchParams(); if (f.key !== 'all') p.set('show', f.key); setParams(p, { replace: true }); }}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold cursor-pointer ${filter === f.key ? 'border-transparent bg-btn text-white' : 'border-line2 bg-card text-text2 hover:bg-hover'}`}
          >
            {f.label} · {count(f.key)}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {visible.length === 0 ? (
          <EmptyState title="Nobody here right now" text="No reportees match this filter." actionLabel="Show everyone" onAction={() => setParams({}, { replace: true })} />
        ) : (
          <ul className="grid grid-cols-1 gap-4 min-[900px]:grid-cols-2 min-[1200px]:grid-cols-3">
            {visible.map((m) => <MemberCard key={m.person.id} m={m} />)}
          </ul>
        )}
      </div>
    </div>
  );
}
