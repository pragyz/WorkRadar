import type { SummaryLine } from '../types';
import { FILTER_OPTIONS, makeFilter, type FilterKey, type Intent, type ParsedQuery } from './searchParser';

/** Strict checks for anything an LLM returns. Anything that fails is discarded and the rule-based result is used. */

export function validateSummary(raw: unknown, validIds: Set<string>): SummaryLine[] | null {
  const lines = (raw as { lines?: unknown })?.lines;
  if (!Array.isArray(lines) || lines.length < 3 || lines.length > 5) return null;
  const out: SummaryLine[] = [];
  for (const l of lines) {
    const text = (l as SummaryLine)?.text;
    const ids = (l as SummaryLine)?.itemIds;
    if (typeof text !== 'string' || text.trim().length < 10 || text.length > 400) return null;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 5) return null;
    if (!ids.every((id) => typeof id === 'string' && validIds.has(id))) return null;
    out.push({ text: text.trim(), itemIds: [...new Set(ids)] });
  }
  return out;
}

const INTENTS: Intent[] = ['who', 'what', 'count', 'list'];

export function validateQuery(raw: unknown): ParsedQuery | null {
  const r = raw as { intent?: unknown; filters?: unknown; keyword?: unknown };
  if (!r || typeof r.intent !== 'string' || !INTENTS.includes(r.intent as Intent) || !Array.isArray(r.filters)) return null;
  if (r.filters.length > 8) return null;
  const filters = [];
  for (const f of r.filters) {
    const key = (f as { key?: unknown })?.key as FilterKey;
    const value = (f as { value?: unknown })?.value;
    if (typeof key !== 'string' || typeof value !== 'string' || !FILTER_OPTIONS[key]) return null;
    if (!FILTER_OPTIONS[key].some((o) => o.value === value)) return null;
    filters.push(makeFilter(key, value));
  }
  const keyword = typeof r.keyword === 'string' && r.keyword.trim() ? r.keyword.trim().slice(0, 120) : undefined;
  if (filters.length === 0 && !keyword) return null;
  return { intent: r.intent as Intent, filters, keyword: filters.length ? undefined : keyword };
}
