import type { DerivedItem, SummaryLine } from '../types';
import { buildSummary } from './summary';
import { parseQuery, type ParsedQuery } from './searchParser';

/**
 * Optional LLM hook. Off by default: both functions call the rule-based versions.
 * If VITE_LLM_ENDPOINT is set, they POST to that endpoint (a serverless function that keeps the API key
 * server-side) and fall back to the rules on any error or invalid response.
 */
const ENDPOINT = (import.meta.env?.VITE_LLM_ENDPOINT as string | undefined) || '';

async function post<T>(body: unknown): Promise<T | null> {
  if (!ENDPOINT) return null;
  try {
    const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function summarize(items: DerivedItem[], now: Date = new Date()): Promise<SummaryLine[]> {
  const fallback = buildSummary(items, now);
  const remote = await post<{ lines?: SummaryLine[] }>({ type: 'summary', items: items.filter((i) => i.isActive) });
  const ids = new Set(items.map((i) => i.id));
  const lines = remote?.lines;
  if (!Array.isArray(lines)) return fallback;
  const valid = lines.filter(
    (l) => typeof l?.text === 'string' && Array.isArray(l.itemIds) && l.itemIds.length > 0 && l.itemIds.every((id) => ids.has(id)),
  );
  return valid.length >= 3 && valid.length === lines.length ? valid.slice(0, 5) : fallback;
}

export async function parseQuestion(q: string): Promise<ParsedQuery> {
  const remote = await post<ParsedQuery>({ type: 'query', q });
  if (remote && Array.isArray(remote.filters) && remote.intent) return remote;
  return parseQuery(q);
}
