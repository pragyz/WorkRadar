// Vercel serverless function: POST /api/llm
// The Anthropic API key is read from process.env on the server and never reaches the browser bundle.
// Env: ANTHROPIC_API_KEY (required to enable), LLM_MODEL (optional, default claude-haiku-5-5).
// Every response is validated here; the browser validates again and falls back to the rule-based logic.

interface Req { method?: string; body?: unknown }
interface Res { status(code: number): Res; json(body: unknown): void; setHeader(k: string, v: string): void }

const MODEL = process.env.LLM_MODEL || 'claude-haiku-5-5';
const FILTERS: Record<string, string[]> = {
  status: ['blocked', 'not_blocked', 'done', 'snoozed', 'open'],
  priority: ['urgent', 'today', 'fyi'],
  team: ['Support', 'Engineering'],
  topic: ['Payments', 'Release 4.12', 'Support queue', 'Checkout app', 'Team admin'],
  source: ['slack', 'jira', 'github', 'email'],
  person: ['rohan', 'sana', 'vikram', 'arjun', 'divya', 'priya', 'neha', 'meera', 'farhan', 'kabir'],
  when: ['today', 'yesterday', 'this_week', 'last_week'],
  waiting: ['me'],
};

async function callModel(system: string, user: string): Promise<unknown> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('not configured');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 900, system, messages: [{ role: 'user', content: user }] }),
  });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = data.content?.find((c) => c.type === 'text')?.text ?? '';
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('no json');
  return JSON.parse(text.slice(start, end + 1));
}

function validSummary(raw: unknown, ids: Set<string>) {
  const lines = (raw as { lines?: unknown })?.lines;
  if (!Array.isArray(lines) || lines.length < 3 || lines.length > 5) return null;
  for (const l of lines) {
    const t = (l as { text?: unknown })?.text;
    const i = (l as { itemIds?: unknown })?.itemIds;
    if (typeof t !== 'string' || t.length < 10 || t.length > 400) return null;
    if (!Array.isArray(i) || i.length === 0 || !i.every((x) => typeof x === 'string' && ids.has(x))) return null;
  }
  return { lines };
}

function validQuery(raw: unknown) {
  const r = raw as { intent?: unknown; filters?: unknown; keyword?: unknown };
  if (!['who', 'what', 'count', 'list'].includes(String(r?.intent)) || !Array.isArray(r.filters) || r.filters.length > 8) return null;
  for (const f of r.filters) {
    const k = (f as { key?: string })?.key;
    const v = (f as { value?: string })?.value;
    if (!k || !FILTERS[k] || !FILTERS[k].includes(String(v))) return null;
  }
  return { intent: r.intent, filters: r.filters, keyword: typeof r.keyword === 'string' ? r.keyword.slice(0, 120) : undefined };
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = req.body as { type?: string; items?: unknown; q?: unknown } | undefined;
  try {
    if (body?.type === 'summary') {
      if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 60) return res.status(400).json({ error: 'bad items' });
      const items = body.items.map((i: Record<string, unknown>) => ({
        id: String(i.id), ref: String(i.ref), title: String(i.title).slice(0, 160), owner: String(i.ownerId),
        priority: i.priority, status: i.status, why: String(i.why ?? '').slice(0, 200), body: String(i.body ?? '').slice(0, 300),
      }));
      const ids = new Set(items.map((i) => i.id));
      const out = await callModel(
        'You write a daily summary for an engineering manager. Use ONLY the items given. Reply with JSON only: {"lines":[{"text":string,"itemIds":string[]}]}. 3 to 5 lines, each one short sentence of at most 15 words, each citing 1 to 3 item ids taken from the input. Never invent facts or ids.',
        JSON.stringify(items),
      );
      const ok = validSummary(out, ids);
      return ok ? res.status(200).json(ok) : res.status(502).json({ error: 'invalid model output' });
    }
    if (body?.type === 'query') {
      if (typeof body.q !== 'string' || body.q.length === 0 || body.q.length > 200) return res.status(400).json({ error: 'bad query' });
      const out = await callModel(
        `Turn a manager's question into search filters. Reply with JSON only: {"intent":"who"|"what"|"count"|"list","filters":[{"key":string,"value":string}],"keyword":string|null}. Allowed filters: ${JSON.stringify(FILTERS)}. If nothing fits, use no filters and put the question in keyword.`,
        body.q,
      );
      const ok = validQuery(out);
      return ok ? res.status(200).json(ok) : res.status(502).json({ error: 'invalid model output' });
    }
    return res.status(400).json({ error: 'unknown type' });
  } catch {
    return res.status(502).json({ error: 'llm unavailable' });
  }
}
