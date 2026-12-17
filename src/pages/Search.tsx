import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Plus, Search as SearchIcon, Sparkles, X } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { MenuButton, menuItem } from '../components/MenuButton';
import { PriorityBadge } from '../components/PriorityBadge';
import { SourceChip, sourceRefText } from '../components/SourceChip';
import { StatusBadge } from '../components/StatusBadge';
import { btnPrimary, card } from '../components/ui';
import { formatAge } from '../data/clock';
import { person } from '../data/people';
import { LLM_ENABLED, parseQuestion } from '../logic/llm';
import { answerLine, applySearch, keywordTokens } from '../logic/search';
import { FILTER_LABELS, FILTER_OPTIONS, makeFilter, parseQuery, suggestCorrection, type Filter, type FilterKey, type ParsedQuery } from '../logic/searchParser';
import { useStore } from '../state/store';
import { usePageTitle } from './usePageTitle';

const EXAMPLES = ['Who is blocked on payments?', 'Urgent items from support this week', 'PRs waiting on my review', 'What did the team finish this week?'];

function highlight(text: string, kw?: string): ReactNode {
  if (!kw) return text;
  const tokens = keywordTokens(kw).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!tokens.length) return text;
  const parts = text.split(new RegExp(`(${tokens.join('|')})`, 'ig'));
  return parts.map((p, i) => (i % 2 === 1 ? <mark key={i}>{p}</mark> : <Fragment key={i}>{p}</Fragment>));
}

export default function Search() {
  usePageTitle('Search');
  const { items, state } = useStore();
  const { now } = state;
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const ruleParsed = useMemo(() => parseQuery(q), [q]);
  // Rule-based parse is instant; with the optional LLM hook on, its (validated) parse replaces it when it arrives.
  const [llmParsed, setLlmParsed] = useState<{ q: string; p: ParsedQuery } | null>(null);
  useEffect(() => {
    if (!LLM_ENABLED || !q.trim()) return;
    let live = true;
    parseQuestion(q).then((p) => live && setLlmParsed({ q, p }));
    return () => { live = false; };
  }, [q]);
  const parsed = llmParsed?.q === q ? llmParsed.p : ruleParsed;
  const [filters, setFilters] = useState<Filter[]>(parsed.filters);
  // With chips, words the chips did not use ("acme" in "emails from acme") become a removable Words chip.
  const chipMode = parsed.filters.length > 0;
  const [words, setWords] = useState<string | undefined>(chipMode ? parsed.keyword : undefined);
  const [editing, setEditing] = useState<number | null>(null);

  useEffect(() => { setText(q); setFilters(parsed.filters); setWords(parsed.filters.length > 0 ? parsed.keyword : undefined); setEditing(null); }, [q, parsed]);

  const search = useMemo(() => {
    if (!q.trim()) return { results: [] as typeof items, keyword: undefined as string | undefined, note: null as string | null, chips: false };
    if (!chipMode) return { results: applySearch(items, [], parsed.keyword, now), keyword: parsed.keyword, note: null, chips: false };
    if (filters.length === 0 && !words) return { results: applySearch(items, [], undefined, now), keyword: undefined, note: 'No filters left, so this shows every item. Add a filter or ask again to narrow it down.', chips: false };
    const exact = applySearch(items, filters, words, now);
    if (exact.length > 0 || !words || filters.length === 0) return { results: exact, keyword: words, note: null, chips: filters.length > 0 };
    // Nothing matches the chips and the extra words together: say so, then try the whole question as
    // a keyword, and otherwise the chips alone.
    const kwOnly = parsed.keyword !== words ? applySearch(items, [], q, now) : [];
    if (kwOnly.length > 0) return { results: kwOnly, keyword: q, note: `Nothing matches the filters plus "${words}". Showing keyword matches for "${q}" instead.`, chips: false };
    return { results: applySearch(items, filters, undefined, now), keyword: undefined, note: `Nothing also mentions "${words}". Showing results for the filters only.`, chips: true };
  }, [items, filters, words, q, now, chipMode, parsed.keyword]);
  const { results, keyword } = search;
  const didYouMean = useMemo(() => (q.trim() && !chipMode && results.length === 0 ? suggestCorrection(q) : null), [q, chipMode, results.length]);
  const answer = q.trim() && search.chips ? answerLine(parsed.intent, results, true) : null;
  const ask = (v: string) => { const p = new URLSearchParams(); if (v.trim()) p.set('q', v.trim()); setParams(p); };

  // A key can hold more than one value (they are ORed), so offer every value not already used.
  const unused = (k: FilterKey) => FILTER_OPTIONS[k].filter((o) => !filters.some((f) => f.key === k && f.value === o.value));
  const addable = (Object.keys(FILTER_LABELS) as FilterKey[]).filter((k) => unused(k).length > 0);

  return (
    <div>
      <h1 className="text-[32px] font-bold">Search</h1>
      <p className="mt-1 mb-5 text-muted">Ask in plain words or type a keyword · Slack, Jira, GitHub and Email</p>

      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex flex-wrap gap-2" role="search">
        <div className="relative min-w-60 flex-1">
          <SearchIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={text} onChange={(e) => setText(e.target.value)} aria-label="Ask WorkRadar" autoFocus
            placeholder="Ask a question or search a keyword"
            className="min-h-14 w-full rounded-[12px] border border-line2 bg-card pl-11 pr-4 text-[16px] text-text placeholder:text-muted"
          />
        </div>
        <button type="submit" className={`${btnPrimary} min-h-14 px-6`}>Ask WorkRadar</button>
      </form>

      {!q.trim() && (
        <div className="mt-4 flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => ask(e)} className="min-h-11 rounded-full border border-line2 bg-card px-4 text-sm text-text2 hover:bg-hover cursor-pointer">{e}</button>
          ))}
        </div>
      )}

      {q.trim() && (
        <>
          {chipMode && (
            <section className="mt-5" aria-label="Understood as">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-text2">Understood as</span>
                {filters.map((f, idx) => (
                  <span key={f.key + f.value} className="relative inline-flex items-center rounded-full border border-[var(--tint-line)] bg-tint text-sm text-link">
                    <button type="button" aria-label={`Change ${f.label}`} onClick={() => setEditing(editing === idx ? null : idx)} className="min-h-11 rounded-l-full pl-3.5 pr-2 font-medium cursor-pointer">{f.label}</button>
                    <button type="button" aria-label={`Remove ${f.label}`} onClick={() => setFilters(filters.filter((_, i) => i !== idx))} className="flex min-h-11 min-w-9 items-center justify-center rounded-r-full pr-2 cursor-pointer"><X size={14} aria-hidden /></button>
                    {editing === idx && (
                      <select
                        autoFocus aria-label={`Value for ${FILTER_LABELS[f.key]}`} value={f.value}
                        onChange={(e) => {
                          const v = e.target.value;
                          // Changing a chip to a value another chip already has merges the two instead of duplicating it.
                          const dup = filters.some((x, i) => i !== idx && x.key === f.key && x.value === v);
                          setFilters(dup ? filters.filter((_, i) => i !== idx) : filters.map((x, i) => (i === idx ? makeFilter(f.key, v) : x)));
                          setEditing(null);
                        }}
                        onBlur={() => setEditing(null)} onKeyDown={(e) => e.key === 'Escape' && setEditing(null)}
                        className="absolute left-0 top-full z-20 mt-1 min-h-11 rounded-lg border border-line2 bg-card px-2 text-text"
                      >
                        {FILTER_OPTIONS[f.key].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    )}
                  </span>
                ))}
                {words && (
                  <span className="inline-flex items-center rounded-full border border-[var(--tint-line)] bg-tint text-sm text-link">
                    <span className="pl-3.5 pr-2 font-medium">Words: {words}</span>
                    <button type="button" aria-label={`Remove Words: ${words}`} onClick={() => setWords(undefined)} className="flex min-h-11 min-w-9 items-center justify-center rounded-r-full pr-2 cursor-pointer"><X size={14} aria-hidden /></button>
                  </span>
                )}
                {addable.length > 0 && (
                  <MenuButton className="inline-flex min-h-11 items-center gap-1 rounded-full border border-dashed border-line2 px-3.5 text-sm text-text2 hover:bg-hover cursor-pointer" label={<><Plus size={14} aria-hidden /> Add filter</>}>
                    {(close) => addable.map((k) => (
                      <div key={k} role="group" aria-label={FILTER_LABELS[k]}>
                        <p className="px-3 pt-2 text-[13px] font-semibold text-muted">{FILTER_LABELS[k]}</p>
                        {unused(k).slice(0, 8).map((o) => (
                          <button key={o.value} type="button" role="menuitem" className={menuItem} onClick={() => { close(); setFilters([...filters, makeFilter(k, o.value)]); }}>{o.label}</button>
                        ))}
                      </div>
                    ))}
                  </MenuButton>
                )}
              </div>
              <p className="mt-1 text-[13px] text-muted">Remove a chip if WorkRadar got it wrong</p>
            </section>
          )}

          {answer && (
            <section className="mt-5 rounded-[14px] border border-[var(--tint-line)] bg-tint p-4" aria-label="Answer">
              <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-link"><Sparkles size={13} aria-hidden /> Answer · AI · from the {results.length} items below</span>
              <p className="mt-1">{answer}</p>
            </section>
          )}
          {search.note && <p role="status" className="mt-5 text-sm text-text2">{search.note}</p>}
          {!answer && !search.note && keyword && results.length > 0 && (
            <p className="mt-5 text-sm text-text2">{results.length} keyword match{results.length === 1 ? '' : 'es'} for "{keyword}"</p>
          )}

          {didYouMean && (
            <p className="mt-5 text-sm text-text2">
              Did you mean: <button type="button" onClick={() => ask(didYouMean)} className="min-h-11 font-semibold text-link underline cursor-pointer">{didYouMean}</button>?
            </p>
          )}
          <div className="mt-5">
            {results.length === 0 ? (
              keyword ? (
                <EmptyState title="No results" text={keywordTokens(keyword).length === 0 ? `"${keyword}" is too common to search for. Try a teammate's name, a ticket number or a topic.` : `No results for "${keyword}". Try a teammate's name or fewer words.`} actionLabel="Clear search" onAction={() => ask('')} />
              ) : (
                <EmptyState title="No results" text="Nothing matches that question. Try removing a chip, asking more broadly, or one of the examples above. Search covers the last 30 days." actionLabel="Clear filters" onAction={() => { setFilters([]); setWords(undefined); }} />
              )
            ) : (
              <ul className={card}>
                {results.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                    <PriorityBadge priority={i.priority} />
                    <div className="min-w-60 flex-1">
                      <Link to={`/items/${i.id}`} className="flex min-h-11 items-center font-semibold text-text hover:text-link hover:underline">{highlight(i.title, keyword)}</Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                        <SourceChip source={i.source} text={highlight(sourceRefText(i), keyword)} />
                        <span>{person(i.ownerId).name} · {i.team} · {formatAge(i.updatedAt, now)} ago</span>
                      </div>
                    </div>
                    <StatusBadge item={i} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
