import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { ChevronDown, ChevronUp, RefreshCw, Search as SearchIcon, Sparkles } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { ErrorBanner } from '../components/ErrorBanner';
import { Skeleton } from '../components/Skeleton';
import { SOURCE_NAME, SourceChip, citeLabel } from '../components/SourceChip';
import { card } from '../components/ui';
import { formatAge, formatDateLong, formatDuration, formatTime } from '../data/clock';
import { firstName, person } from '../data/people';
import { toDayValue } from '../logic/done';
import { blockedPeople, glance, headline, needsAttention, topWorkToday, whatHappened } from '../logic/dashboard';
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
  // Collapsed by default so the tiles below stay in view; the first line stays as a preview.
  const [expanded, setExpanded] = useState(false);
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
  const visible = expanded ? shown : shown.slice(0, 1);

  return (
    <section className={`${card} p-5`} aria-labelledby="sum-h">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 id="sum-h" className="text-[20px] font-semibold">Your team in the last 24 hours</h2>
        <span className="text-[13px] text-muted">From {n} items</span>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--tint-line)] bg-tint px-2.5 py-0.5 text-[13px] font-semibold text-link">
          <Sparkles size={13} aria-hidden /> AI summary
        </span>
        <div className="ml-auto flex items-center">
        {!loading && shown.length > 1 && (
          <button
            type="button" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded} aria-controls="sum-lines"
            className="inline-flex min-h-11 items-center gap-1 rounded-[10px] px-3 text-sm font-semibold text-link hover:bg-hover cursor-pointer"
          >
            {expanded ? <>Show less <ChevronUp size={16} aria-hidden /></> : <>Show more <ChevronDown size={16} aria-hidden /></>}
          </button>
        )}
        <button type="button" onClick={() => generate(600)} disabled={loading}
          className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-sm font-semibold text-link hover:bg-hover cursor-pointer disabled:opacity-60">
          <RefreshCw size={15} className={loading ? 'wr-spin' : ''} aria-hidden /> Regenerate
        </button>
        </div>
      </div>
      {loading ? (
        <Skeleton lines={expanded ? 4 : 2} label={`Reading ${n} items from 4 sources…`} />
      ) : (
        <ul id="sum-lines" className="space-y-3">
          {visible.map((l, idx) => (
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
    </section>
  );
}

const SLICE: Record<string, string> = { urgent: 'var(--c-urgent)', today: 'var(--c-today)', fyi: 'var(--c-fyi)' };
const AGE_COLOR: Record<string, string> = { fresh: 'var(--age-1)', mid: 'var(--age-2)', stale: 'var(--age-3)' };
const rowLink = 'flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm no-underline hover:bg-hover focus-visible:bg-hover';

function ChartCard({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className={`${card} p-5`} aria-label={title}>
      <h3 className="text-[16px] font-semibold">{title}</h3>
      {sub && <p className="text-[13px] text-muted">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

interface Arc { value: number; color: string; to?: string; label: string }

/** A ring made of arcs, clockwise from 12 o'clock. An arc with `to` is a link. */
function Ring({ parts, size = 130, stroke = 20, children, label }: { parts: Arc[]; size?: number; stroke?: number; children: ReactNode; label: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = parts.reduce((a, x) => a + x.value, 0);
  const shown = parts.filter((x) => x.value > 0);
  let offset = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="group" aria-label={label} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-track)" strokeWidth={stroke} />
        {total > 0 && shown.map((x, k) => {
          const len = (x.value / total) * c;
          const gap = shown.length > 1 ? 2 : 0;
          const arc = <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={x.color} strokeWidth={stroke}
            strokeDasharray={`${Math.max(0, len - gap)} ${c}`} strokeDashoffset={-offset} className={x.to ? 'transition-opacity hover:opacity-75' : ''} />;
          offset += len;
          return x.to ? (
            <Link key={k} to={x.to} aria-label={x.label} className="cursor-pointer outline-offset-2">{arc}</Link>
          ) : <g key={k}>{arc}</g>;
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

function Glance({ items }: { items: DerivedItem[] }) {
  const { state } = useStore();
  const g = glance(items, state.now);
  const todayStr = toDayValue(state.now);
  const maxBlocked = Math.max(1, ...g.blocked.map((x) => x.count));
  const maxWait = Math.max(1, ...g.waiting.map((x) => x.hours));
  const maxWeek = Math.max(1, ...g.week.map((x) => x.count));
  const weekTotal = g.week.reduce((a, x) => a + x.count, 0);
  const ageTotal = g.ageing.reduce((a, x) => a + x.count, 0);
  const pctDone = g.totalToday ? Math.round((g.doneToday / g.totalToday) * 100) : 0;
  const W = 240, H = 72, PX = 20, PT = 18;
  const pts = g.week.map((x, k) => [PX + (k * (W - 2 * PX)) / 6, H - PT - (x.count / maxWeek) * (H - 2 * PT - 4)] as const);
  const line = pts.map((q) => q.join(',')).join(' ');
  const area = `${PX},${H - PT} ${line} ${W - PX},${H - PT}`;

  return (
    <section aria-labelledby="glance-h" className="mt-5">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <h2 id="glance-h" className="text-[18px] font-semibold">At a glance</h2>
        <p className="text-[13px] text-muted">Click a slice, bar, point or label to open those items.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 min-[900px]:grid-cols-2 min-[1280px]:grid-cols-3">
        <ChartCard title="Work by priority" sub={`${g.total} open items, not snoozed`}>
          <div className="flex items-center gap-5">
            <Ring label="Open work by priority" parts={g.byPriority.map((x) => ({ value: x.count, color: SLICE[x.key], to: `/feed?tab=${x.key}`, label: `${x.label}: ${x.count}. Open the ${x.label} list.` }))}>
              <span className="text-[28px] font-bold leading-none">{g.total}</span>
              <span className="text-[12px] text-muted">open</span>
            </Ring>
            <ul className="min-w-0 flex-1">
              {g.byPriority.map((x) => (
                <li key={x.key}>
                  <Link to={`/feed?tab=${x.key}`} className={rowLink}>
                    <span className="inline-block h-3 w-3 rounded-sm" style={{ background: SLICE[x.key] }} aria-hidden />
                    <span className="font-semibold text-text">{x.label}</span>
                    <span className="ml-auto text-muted">{x.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </ChartCard>

        <ChartCard title="Who is blocked" sub="Blocked items per person. Click a bar to see them.">
          {g.blocked.length === 0 ? <Empty text="Nobody is blocked." /> : (
            <ul className="space-y-1">
              {g.blocked.map((x) => (
                <li key={x.personId}>
                  <Link to={`/feed?blocked=${x.personId}`}
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-sm no-underline hover:bg-hover focus-visible:bg-hover"
                    aria-label={`${x.name}: ${x.count} blocked item${x.count === 1 ? '' : 's'}. Open the list.`}>
                    <span className="w-16 shrink-0 truncate font-medium text-text">{firstName(x.personId)}</span>
                    <span className="h-4 flex-1 overflow-hidden rounded-full bg-chip" aria-hidden>
                      <span className="block h-full rounded-full" style={{ width: `${(x.count / maxBlocked) * 100}%`, background: 'var(--c-blocked)' }} />
                    </span>
                    <span className="w-5 text-right font-semibold text-text">{x.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>

        <ChartCard title="What happened" sub={`${weekTotal} finished in the last 7 days. Click a day to list work finished from then on.`}>
          <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full max-w-[340px]" role="group" aria-label="Items finished per day">
            <line x1={PX} x2={W - PX} y1={H - PT} y2={H - PT} stroke="var(--line2)" strokeWidth="1" />
            <defs><linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--c-point)" stopOpacity="0.38" /><stop offset="100%" stopColor="var(--c-point)" stopOpacity="0" /></linearGradient></defs>
            <polygon points={area} fill="url(#spark-fill)" />
            <polyline points={line} fill="none" stroke="var(--c-point)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {pts.map(([x, y], k) => {
              const d = g.week[k];
              return (
                <Link key={k} to={`/done?from=${d.day}`} aria-label={`${d.today ? 'Today' : d.label}: ${d.count} finished. Open the Done list from this day.`} className="cursor-pointer outline-offset-2">
                  <rect x={x - 17} y={0} width={34} height={H + 22} fill="transparent" />
                  {d.today && <circle cx={x} cy={y} r={9} fill="var(--c-point)" opacity="0.25" />}
                  <circle cx={x} cy={y} r={d.today ? 6 : 3} fill={d.today ? 'var(--c-point)' : 'var(--c-dim)'} stroke={d.today ? 'var(--card)' : 'none'} strokeWidth="2" />
                  {d.count > 0 && <text x={x} y={y - 9} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text)">{d.count}</text>}
                  <text x={x} y={H + 14} textAnchor="middle" fontSize="10" fill={d.today ? 'var(--text)' : 'var(--c-label)'} fontWeight={d.today ? 700 : 400}>{d.today ? 'Today' : d.label}</text>
                </Link>
              );
            })}
          </svg>
          <p className="mt-1 text-sm text-text2"><span className="font-semibold text-text">{g.week[6].count}</span> finished today</p>
        </ChartCard>

        <ChartCard title="Done today" sub="Finished out of everything on today's plate. Click to open the list.">
          <div className="flex items-center gap-5">
            <Ring size={120} stroke={16} label="Done today"
              parts={[{ value: g.doneToday, color: 'var(--c-ok)', to: `/done?from=${todayStr}`, label: `${g.doneToday} of ${g.totalToday} done today. Open the Done list.` }, { value: Math.max(0, g.totalToday - g.doneToday), color: 'var(--c-track)', to: '/feed', label: `${g.totalToday - g.doneToday} still open. Open the feed.` }]}>
              <span className="text-[24px] font-bold leading-none">{pctDone}%</span>
            </Ring>
            <ul className="min-w-0 flex-1">
              <li><Link to={`/done?from=${todayStr}`} className={rowLink}><span className="inline-block h-3 w-3 rounded-sm" style={{ background: 'var(--c-ok)' }} aria-hidden /><span className="font-semibold text-text">Done</span><span className="ml-auto text-muted">{g.doneToday}</span></Link></li>
              <li><Link to="/feed" className={rowLink}><span className="inline-block h-3 w-3 rounded-sm border border-line2" style={{ background: 'var(--c-track)' }} aria-hidden /><span className="font-semibold text-text">Still open</span><span className="ml-auto text-muted">{g.totalToday - g.doneToday}</span></Link></li>
            </ul>
          </div>
        </ChartCard>

        <ChartCard title="Ageing" sub="Open items by time since the last update. Click to filter the feed.">
          <div className="relative my-3.5">
            <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" style={{ background: 'var(--c-track)', boxShadow: '0 0 0 1px var(--line2)' }} aria-hidden>
              {g.ageing.map((x) => x.count > 0 && (
                <span key={x.key} className="block h-full" style={{ width: `${(x.count / ageTotal) * 100}%`, minWidth: 18, background: AGE_COLOR[x.key] }} />
              ))}
            </div>
            {/* Links sit over the bar and are taller than it, so they are easy to hit. */}
            <div role="group" aria-label="Open items by age" className="absolute inset-x-0 -inset-y-3.5 flex gap-0.5">
              {g.ageing.map((x) => x.count > 0 && (
                <Link key={x.key} to={`/feed?age=${x.key}`} aria-label={`${x.label}: ${x.count}. Open these in the feed.`}
                  className="block h-full rounded-md hover:bg-white/10" style={{ width: `${(x.count / ageTotal) * 100}%`, minWidth: 18 }} />
              ))}
            </div>
          </div>
          <ul className="mt-2">
            {g.ageing.map((x) => (
              <li key={x.key}>
                <Link to={`/feed?age=${x.key}`} className={rowLink}>
                  <span className="inline-block h-3 w-3 rounded-sm" style={{ background: AGE_COLOR[x.key] }} aria-hidden />
                  <span className="font-semibold text-text">{x.label}</span>
                  <span className="ml-auto text-muted">{x.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </ChartCard>

        <ChartCard title="Waiting on you" sub="Reviews and decisions only you can give, by how long they have waited. Click one to open it.">
          {g.waiting.length === 0 ? <Empty text="Nothing is waiting on you." /> : (
            <ul className="space-y-1">
              {g.waiting.slice(0, 5).map((x) => (
                <li key={x.id}>
                  <Link to={`/items/${x.id}`} className="block min-h-11 rounded-lg px-2 py-1.5 text-sm no-underline hover:bg-hover focus-visible:bg-hover"
                    aria-label={`${firstName(x.ownerId)} is waiting on you: ${x.title}. Waiting ${formatDuration(x.since, state.now)}. Open it.`}>
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-medium text-text">{firstName(x.ownerId)} · <span className="font-normal text-text2">{x.title.replace(/^[A-Z][a-z]+:\s+/, '')}</span></span>
                      <span className="shrink-0 text-muted">{formatDuration(x.since, state.now)}</span>
                    </span>
                    <span className="mt-1 block h-3 overflow-hidden rounded-full" style={{ background: 'var(--c-track)' }} aria-hidden>
                      <span className="block h-full rounded-full" style={{ width: `${Math.max(4, (x.hours / maxWait) * 100)}%`, background: 'var(--c-point)' }} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
      </div>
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
  // Before 5 am it is still "evening", not "morning".
  const greet = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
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

      <Glance items={items} />

      <div className="mt-6 grid grid-cols-1 gap-4 min-[900px]:grid-cols-2">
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
            {happened.slice(0, 3).map((i) => (
              i.markedDone
                ? <TileRow key={i.id} item={i} avatarId="pragya" title={i.title} meta={`You cleared · ${formatAge(i.actedAt ?? i.updatedAt, now)} ago · still open in ${SOURCE_NAME[i.source]}`} />
                : <TileRow key={i.id} item={i} avatarId={i.ownerId} title={i.title} meta={`${person(i.ownerId).name} · ${formatAge(i.updatedAt, now)} ago`} />
            ))}
          </ul>
          {happened.length === 0 && <Empty text="No updates yet." />}
        </Tile>
      </div>

    </div>
  );
}
