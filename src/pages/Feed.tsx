import { useSearchParams } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { ItemRow } from '../components/ItemRow';
import { SOURCE_NAME } from '../components/SourceChip';
import { card } from '../components/ui';
import { formatWhen } from '../data/clock';
import { AGE_KEYS, AGE_LABEL, ageBucket, type AgeKey } from '../logic/dashboard';
import { PEOPLE, person } from '../data/people';
import { useStore } from '../state/store';
import type { Priority, Source } from '../types';
import { usePageTitle } from './usePageTitle';

const PEOPLE_IDS = new Set(PEOPLE.map((p) => p.id));
const TABS: { key: 'all' | Priority; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'urgent', label: 'Urgent' }, { key: 'today', label: 'Today' }, { key: 'fyi', label: 'FYI' },
];
const GROUPS: { key: Priority; label: string }[] = [
  { key: 'urgent', label: 'Urgent' }, { key: 'today', label: 'Today' }, { key: 'fyi', label: 'FYI' },
];

export default function Feed() {
  usePageTitle('Priority feed');
  const { items, state } = useStore();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.key === params.get('tab'))?.key ?? 'all') as 'all' | Priority;
  const source = (['slack', 'jira', 'github', 'email'] as Source[]).find((s) => s === params.get('source'));

  const age = AGE_KEYS.find((a) => a === params.get('age')) as AgeKey | undefined;

  const blockedId = params.get('blocked') ?? undefined;
  const blockedName = blockedId && PEOPLE_IDS.has(blockedId) ? person(blockedId).name : undefined;

  const set = (k: string, v?: string) => {
    const p = new URLSearchParams(params);
    if (v && v !== 'all') p.set(k, v); else p.delete(k);
    setParams(p, { replace: true });
  };

  const active = items.filter((i) => i.isActive);
  const filtered = active.filter((i) => (!source || i.source === source) && (!age || ageBucket(i, state.now) === age) && (!blockedName || (i.ownerId === blockedId && !!(i.signals.blocked || i.status === 'blocked'))));
  const count = (k: 'all' | Priority) => (k === 'all' ? filtered.length : filtered.filter((i) => i.priority === k).length);
  const visible = filtered.filter((i) => tab === 'all' || i.priority === tab);
  const snoozed = items.filter((i) => i.isSnoozed);

  return (
    <div>
      <ErrorBanner />
      <h1 className="text-[32px] font-bold">Priority feed</h1>
      <p className="mt-1 text-muted">Ranked by what needs you, not by time · {active.length} open items</p>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Priority">
        {TABS.map((t) => (
          <button
            key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => set('tab', t.key)}
            className={`min-h-11 rounded-full px-4 text-sm font-semibold cursor-pointer border ${tab === t.key ? 'bg-btn text-white border-transparent' : 'bg-card text-text2 border-line2 hover:bg-hover'}`}
          >
            {t.label} · {count(t.key)}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-muted">Source</span>
        {(Object.keys(SOURCE_NAME) as Source[]).map((s) => (
          <button
            key={s} type="button" aria-pressed={source === s} onClick={() => set('source', source === s ? undefined : s)}
            className={`min-h-11 rounded-full border px-3.5 text-sm cursor-pointer ${source === s ? 'border-[var(--tint-line)] bg-tint font-semibold text-link' : 'border-line2 bg-card text-text2 hover:bg-hover'}`}
          >
            {SOURCE_NAME[s]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-muted">Last update</span>
        {AGE_KEYS.map((a) => (
          <button
            key={a} type="button" aria-pressed={age === a} onClick={() => set('age', age === a ? undefined : a)}
            className={`min-h-11 rounded-full border px-3.5 text-sm cursor-pointer ${age === a ? 'border-[var(--tint-line)] bg-tint font-semibold text-link' : 'border-line2 bg-card text-text2 hover:bg-hover'}`}
          >
            {AGE_LABEL[a]}
          </button>
        ))}
      </div>

      {blockedName && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-muted">Showing</span>
          <button type="button" onClick={() => set('blocked')} aria-label={`Remove filter: blocked items of ${blockedName}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--tint-line)] bg-tint px-3.5 text-sm font-semibold text-link cursor-pointer">
            Blocked: {blockedName} <span aria-hidden>×</span>
          </button>
        </div>
      )}

      <div className="mt-5 space-y-5">
        {active.length === 0 ? (
          <EmptyState
            title="You're all caught up"
            text={<>Nothing needs you right now.{snoozed.length > 0 && ` ${snoozed.length} snoozed item${snoozed.length === 1 ? '' : 's'} return ${formatWhen(snoozed.map((s) => s.snoozedUntil!).sort()[0], state.now)}.`}</>}
            actionLabel="View snoozed items" to="/snoozed"
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title="Nothing here right now"
            text="No items match this filter. Snoozed items come back at the time you chose."
            actionLabel="Show all items" onAction={() => setParams({}, { replace: true })}
          />
        ) : (
          GROUPS.map((g) => {
            const rows = visible.filter((i) => i.priority === g.key);
            if (rows.length === 0) return null;
            return (
              <section key={g.key} aria-label={g.label}>
                <h2 className="mb-2 text-[18px] font-semibold">{g.label} · {rows.length}</h2>
                <ul className={card}>{rows.map((i) => <ItemRow key={i.id} item={i} />)}</ul>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
