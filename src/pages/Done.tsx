import { CalendarDays, ExternalLink, RotateCcw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { Avatar } from '../components/Avatar';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { SOURCE_NAME, SourceChip, sourceRefText } from '../components/SourceChip';
import { btnOutline, card } from '../components/ui';
import { formatAge, formatTime } from '../data/clock';
import { person } from '../data/people';
import { doneAt, doneList, groupByDay, parseDay, toDayValue } from '../logic/done';
import { useStore } from '../state/store';
import { usePageTitle } from './usePageTitle';

export default function Done() {
  usePageTitle('Done');
  const { items, state, reopen } = useStore();
  const { now } = state;
  const [params, setParams] = useSearchParams();
  const fromValue = params.get('from');
  const from = parseDay(fromValue);

  const setFrom = (value: string | null) => {
    const p = new URLSearchParams();
    if (value && parseDay(value)) p.set('from', value);
    setParams(p, { replace: true });
  };

  const daysAgo = (n: number) => { const d = new Date(now); d.setDate(d.getDate() - n); return toDayValue(d); };
  const presets = [
    { label: 'Today', value: daysAgo(0) },
    { label: 'Last 7 days', value: daysAgo(7) },
    { label: 'All time', value: null as string | null },
  ];

  const all = doneList(items, null);
  const list = doneList(items, from);
  const groups = groupByDay(list, now);
  const fromLabel = from ? from.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '';

  return (
    <div>
      <ErrorBanner />
      <h1 className="text-[32px] font-bold">Done</h1>
      <p className="mt-1 text-muted">
        {from ? `${list.length} item${list.length === 1 ? '' : 's'} finished since ${fromLabel}` : `${all.length} item${all.length === 1 ? '' : 's'} finished`} · done in WorkRadar or in the source tool
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <label className={`${btnOutline} gap-2 font-medium`}>
          <CalendarDays size={16} aria-hidden />
          <span className="text-text2">Done from</span>
          <input
            type="date" value={from ? fromValue! : ''} max={toDayValue(now)}
            onChange={(e) => setFrom(e.target.value || null)}
            className="bg-transparent text-text [color-scheme:inherit]"
          />
        </label>
        {presets.map((p) => {
          const active = (p.value === null && !from) || (p.value !== null && fromValue === p.value);
          return (
            <button
              key={p.label} type="button" aria-pressed={active} onClick={() => setFrom(p.value)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold cursor-pointer ${active ? 'border-transparent bg-btn text-white' : 'border-line2 bg-card text-text2 hover:bg-hover'}`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="mt-5 space-y-5">
        {all.length === 0 ? (
          <EmptyState title="Nothing done yet" text="Items you mark done, and work finished in Slack, Jira, GitHub and Email, show up here." actionLabel="Go to the feed" to="/feed" />
        ) : list.length === 0 ? (
          <EmptyState title="Nothing finished in this range" text={`No items were done since ${fromLabel}.`} actionLabel="Show all time" onAction={() => setFrom(null)} />
        ) : (
          groups.map((g) => (
            <section key={g.key} aria-label={g.label}>
              <h2 className="mb-2 text-[18px] font-semibold">{g.label} · {g.items.length}</h2>
              <ul className={card}>
                {g.items.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                    <Avatar id={i.ownerId} />
                    <div className="min-w-60 flex-1">
                      <Link to={`/items/${i.id}`} className="flex min-h-11 items-center font-semibold text-text hover:text-link hover:underline">{i.title}</Link>
                      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                        <SourceChip source={i.source} text={sourceRefText(i)} />
                        <span>{person(i.ownerId).name} · done {formatTime(doneAt(i))} · {formatAge(doneAt(i), now)} ago{i.markedDone ? ' · marked done by you' : ` · finished in ${SOURCE_NAME[i.source]}`}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {i.markedDone && (
                        <button type="button" className={btnOutline} onClick={() => reopen(i.id)}>
                          <RotateCcw size={15} aria-hidden /> Reopen
                        </button>
                      )}
                      <a
                        href={i.url} target="_blank" rel="noreferrer" className={`${btnOutline} no-underline`}
                        title={i.markedDone ? undefined : `Finished in ${SOURCE_NAME[i.source]}. Reopen it there if more work is needed.`}
                      >
                        Open in {SOURCE_NAME[i.source]} <ExternalLink size={14} aria-hidden />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
