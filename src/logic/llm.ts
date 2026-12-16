import type { DerivedItem, SummaryLine } from '../types';
import { buildSummary } from './summary';
import { parseQuery, type ParsedQuery } from './searchParser';
import { validateQuery, validateSummary } from './llmValidate';

/**
 * Optional LLM hook. Off by default: both functions return the rule-based result.
 * Set VITE_LLM_ENDPOINT (for example /api/llm) to send requests to the serverless function in api/llm.ts,
 * which keeps the API key server-side. Any error, timeout or invalid response falls back to the rules.
 */
const ENDPOINT = (import.meta.env?.VITE_LLM_ENDPOINT as string | undefined) || '';

export const LLM_ENABLED = ENDPOINT !== '';

async function post(body: unknown): Promise<unknown> {
  if (!ENDPOINT) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function summarize(items: DerivedItem[], now: Date = new Date()): Promise<SummaryLine[]> {
  const fallback = buildSummary(items, now);
  if (!LLM_ENABLED) return fallback;
  const active = items.filter((i) => i.isActive);
  const remote = await post({ type: 'summary', items: active });
  return validateSummary(remote, new Set(items.map((i) => i.id))) ?? fallback;
}

export async function parseQuestion(q: string): Promise<ParsedQuery> {
  if (!LLM_ENABLED) return parseQuery(q);
  return validateQuery(await post({ type: 'query', q })) ?? parseQuery(q);
}
