import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { RefreshCw, Search as SearchIcon, Sparkles } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { ErrorBanner } from '../components/ErrorBanner';
import { Skeleton } from '../components/Skeleton';
import { SourceChip, citeLabel } from '../components/SourceChip';
import { card } from '../components/ui';
import { formatAge, formatDateLong, formatTime } from '../data/clock';
import { person } from '../data/people';
import { blockedPeople, headline, needsAttention, topWorkToday, whatHappened } from '../logic/dashboard';
import { summarize } from '../logic/llm';
import { updatedLast24h } from '../logic/summary';
import { useStore } from '../state/store';
import type { DerivedItem, SummaryLine } from '../types';
import { usePageTitle } from './usePageTitle';

let handledSummaryTick = 0;

function SummaryCard() {
  const { items, state } = useStore();
  const { now } = state;
  const n = updatedLast24h(items, now).length;
  const [lines, setLines] = useState<SummaryLine[] | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef({ items, now });
  latest.current = { items, now };
  const run = useRef(0);

  const generate = (delay: number) => {
    const my = ++run.current;
    setLoading(true);
    const wait = new Promise((r) => setTimeout(r, delay));
    Promise.all([summarize(latest.current.items, new Date()), wait]).then(([l]) => {
      if (run.current === my) { setLines(l); setLoading(false); }
    });
  };

  useEffect(() => { generate(600); /* eslint-disable-next-line */ }, []);
  // The Demo panel's "Show AI summary loading" fires once per click, even if the Dashboard mounts afterwards.
  useEffect(() => {
    if (state.summaryTick > handledSummaryTick) { handledSummaryTick = state.summaryTick; generate(3000); }
    /* eslint-disable-next-line */
  }, [state.summaryTick]);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const shown = (lines ?? []).filter((l) => l.itemIds.some((id) => byId.has(id)));

  return (
    <section className={`${card} p-5`} aria-labelledby="sum-h">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="sum-h" className="text-[20px] font-semibold">Your team in the last 24 hours</h2>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--tint-line)] bg-tint px-2.5 py-0.5 text-[13px] font-semibold text-link">
          <Sparkles size={13} aria-hidden /> AI summary
        </span>
        <button type="button" onClick={() => generate(600)} disabled={loading}
          className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-sm font-semibold text-link hover:bg-hover cursor-pointer disabled:opacity-60">
          <RefreshCw size={15} className={loading ? 'wr-spin' : ''} aria-hidden /> Regenerate
        </button>
      </div>
      <p className="mb-4 text-[13px] text-muted">From {n} items · every line links to its source</p>
      {loading ? (
        <Skeleton label={`Reading ${n} items from 4 sources…`} />
      ) : (
        <ul className="space-y-3">
          {shown.map((l, idx) => (
            <li key={idx} className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[15px] leading-relaxed text-text-b" style={{ color: 'var(--text-b)' }}>
              <span>{l.text}</span>
              <span className="inline-flex flex-wrap gap-1.5">
                {l.itemIds.map((id) => {
                  const it = byId.get(id);
                  return it ? <SourceChip key={id} source={it.source} text={citeLabel(it)} to={`/items/${id}`} /> : null;
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[13px] text-muted">AI generated. Check sources before acting.</p>
    </section>
  );
}

function Tile({ title, count, tone, viewAll, children }: { title: string; count: string; tone: string; viewAll: string; children: ReactNode }) {
  return (
    <section className={`${card} flex flex-col p-5`} aria-label={title}>
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-[18px] font-semibold">{title}</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${tone}`}>{count}</span>
        <Link to={viewAll} className="ml-auto inline-flex min-h-11 items-center text-sm font-semibold text-link hover:underline">View all</Link>
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function TileRow({ item, avatarId, title, meta }: { item: DerivedItem; avatarId: string; title: string; meta: string }) {
  return (
    <li>
      <Link to={`/items/${item.id}`} className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 hover:bg-hover">
        <Avatar id={avatarId} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-text">{title}</span>
          <span className="block truncate text-[13px] text-muted">{meta}</span>
        </span>
        <SourceChip source={item.source} text={citeLabel(item)} />
      </Link>
    </li>
  );
}

const Empty = ({ text }: { text: string }) => <p className="px-2 py-4 text-sm text-muted">{text}</p>;

export default function Dashboard() {
  usePageTitle('Dashboard');
  const { items, state, setTileFailed } = useStore();
  const { now } = state;
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); input.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // "We'll retry every 5 minutes" when the tile has failed.
  useEffect(() => {
    if (!state.tileFailed) return;
    const t = setInterval(() => setTileFailed(false), 5 * 60_000);
    return () => clearInterval(t);
  }, [state.tileFailed, setTileFailed]);

  const urgent = needsAttention(items);
  const top = topWorkToday(items);
  const blocked = blockedPeople(items, now);
  const happened = whatHappened(items, now);
  const h = headline(urgent.length, blocked.length);
  const hour = now.getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const sources = state.githubFailed ? 3 : 4;

  return (
    <div>
      <ErrorBanner />
      <p className="text-[13px] text-muted">{formatDateLong(now)} · updated {formatTime(now)} from {sources} sources</p>
      <h1 className="mt-1 text-[32px] font-bold leading-tight">{greet}, Pragya</h1>
      <p className="mt-2 text-[16px] text-text2">
        {h.before}
        {h.link && <Link to="/feed?tab=urgent" className="relative font-semibold text-link underline after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']">{h.link}</Link>}
        {h.after}
      </p>

      <form
        className="relative my-5" role="search"
        onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`); }}
      >
        <SearchIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={input} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search"
          placeholder="Search tickets, threads, PRs, people"
          className="min-h-12 w-full rounded-[12px] border border-line2 bg-card pl-11 pr-14 text-[15px] text-text placeholder:text-muted"
        />
        <kbd className="absolute right-4 top-1/2 -translate-y-1/2 rounded-md border border-line2 bg-chip px-2 text-[13px] text-muted">/</kbd>
      </form>

      <SummaryCard />

      <div className="mt-5 grid grid-cols-1 gap-4 min-[900px]:grid-cols-2">
        <Tile title="Needs attention" count={`${urgent.length} urgent`} tone="bg-urgent-bg text-urgent" viewAll="/feed?tab=urgent">
          <ul>
            {urgent.slice(0, 3).map((i) => <TileRow key={i.id} item={i} avatarId={i.ownerId} title={i.title} meta={`${person(i.ownerId).name} · ${formatAge(i.updatedAt, now)}`} />)}
          </ul>
          {urgent.length === 0 && <Empty text="Nothing urgent right now." />}
        </Tile>

        <Tile title="Top work today" count={`${top.length}`} tone="bg-today-bg text-today" viewAll="/feed?tab=today">
          <ul>
            {top.slice(0, 3).map((i) => <TileRow key={i.id} item={i} avatarId={i.ownerId} title={i.title} meta={`${person(i.ownerId).name} · ${i.why.replace(/\.$/, '')}`} />)}
          </ul>
          {top.length === 0 && <Empty text="Nothing is waiting on you today." />}
        </Tile>

        <Tile title="Who is blocked" count={state.tileFailed ? '–' : `${blocked.length} ${blocked.length === 1 ? 'person' : 'people'}`} tone="bg-blocked-bg text-blocked" viewAll="/search?q=who is blocked">
          {state.tileFailed ? (
            <div role="alert" className="rounded-lg border border-warn-line bg-warn-bg p-4 text-sm text-warn">
              <p>Couldn't load 'Who is blocked'. The rest of the dashboard still works. We'll retry every 5 minutes.</p>
              <button type="button" onClick={() => setTileFailed(false)} className="mt-3 inline-flex min-h-11 items-center rounded-[10px] bg-[var(--w-btn)] px-4 font-semibold text-black cursor-pointer">Retry now</button>
            </div>
          ) : (
            <>
              <ul>
                {blocked.slice(0, 3).map((b) => (
                  <TileRow key={b.person.id} item={b.item} avatarId={b.person.id} title={`${b.person.name}, ${b.person.role}`} meta={`${b.reason} · ${b.duration}`} />
                ))}
              </ul>
              {blocked.length === 0 && <Empty text="Nobody is blocked." />}
            </>
          )}
        </Tile>

        <Tile title="What happened" count={`${happened.length} updates`} tone="bg-chip text-text2" viewAll="/search?q=what did the team finish this week">
          <ul>
            {happened.slice(0, 3).map((i) => <TileRow key={i.id} item={i} avatarId={i.ownerId} title={i.title} meta={`${person(i.ownerId).name} · ${formatAge(i.actedAt ?? i.updatedAt, now)} ago`} />)}
          </ul>
          {happened.length === 0 && <Empty text="No updates yet." />}
        </Tile>
      </div>
    </div>
  );
}
