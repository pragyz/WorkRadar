# WorkRadar

WorkRadar is a single AI-ranked view of what a manager's team did, what is stuck and what needs the manager today, built from the tools the team already works in (Slack, Jira, GitHub, Email). The MVP runs on mock data for one manager, Pragya Bharti, who runs the Platform team (9 reportees). The core loop is **see, understand, act**: read a cited summary, scan a ranked feed with a reason for each rank, open an item, then Assign, Mark done or Snooze. Nothing is written back to the source tools.

## Screenshots

_Add screenshots here: Dashboard, Priority feed, Item detail, Search._

## Features (mapped to the PRD)

- **Dashboard**: headline answer, cited AI summary, four tiles (Needs attention, Top work today, Who is blocked, What happened).
- **Priority feed**: Urgent / Today / FYI tiers, a "Why ranked" line on every row, tab and source filters.
- **Item detail**: AI context with source chips, timeline across sources, linked items, people involved.
- **Team**: one card per reportee with a status (Blocked, Needs you, Working, Nothing open), a one-line summary and their open items. Ordered by who needs attention, with no scores or output rankings.
- **Done**: everything finished, grouped by day, with a "Done from" date picker and Today / Last 7 days / All time presets. Items you marked done can be reopened.
- **Natural-language search**: questions become editable filter chips, with a one-line answer.
- **Actions**: Assign, Snooze, Mark done, Undo; persisted in `localStorage`.
- **Empty, loading and error states**, reachable from the Demo panel.
- Dark theme by default, light theme toggle.

## Run

Requires Node 18 or newer. No API keys or backend are needed.

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # vitest: ranking, summary, search parser
npm run build
```

## Deploy

- **Vercel**: import the GitHub repo, framework preset Vite (build `npm run build`, output `dist`). `vercel.json` rewrites every route to `index.html`, so `/feed` and `/items/it-01` work on a hard refresh.
- **Netlify**: build command `npm run build`, publish directory `dist`. `public/_redirects` (`/*  /index.html  200`) handles the SPA rewrite.

The live demo runs in **rule-based mode** (no LLM).

## Demo script (2 minutes)

Tip: use Demo > Reset demo data first so every run starts the same.

1. Dashboard: read the headline and the cited summary; click a chip to show the source.
2. Feed: Urgent first, read one "Why ranked" line.
3. Open PAY-482: AI context, timeline across Slack, Jira, GitHub and Email.
4. Assign to Sana, Undo; Snooze 1 hour; Mark done the Acme email; back to the dashboard to see the tiles update.
5. Search "Who is blocked on payments?", remove a chip, read the answer line.
6. Demo panel: simulate GitHub failure, Retry; clear the feed to show "You're all caught up".
7. Toggle light mode.

## How the AI works in the MVP

- **Ranking** (`src/logic/rank.ts`): rule-based tiers (Urgent, Today, FYI), a score inside each tier, and a "why ranked" sentence built from the rules that matched.
- **Summary** (`src/logic/summary.ts`): templates over the ranked active items. Every line cites at least one item; a line without a source never renders.
- **Question parser** (`src/logic/searchParser.ts`): keyword and phrase rules turn a question into intent + filters.
- **Optional LLM hook** (`src/logic/llm.ts` + `api/llm.ts`): off by default. See "Optional LLM mode" below.

### Optional LLM mode

With no environment variables the app is fully rule-based and never makes a network call. To let an LLM write the summary and parse questions:

1. Deploy on Vercel (the function lives in `api/llm.ts`).
2. In the Vercel project settings add `ANTHROPIC_API_KEY` (server only) and, optionally, `LLM_MODEL` (default `claude-haiku-5-5`).
3. Add `VITE_LLM_ENDPOINT=/api/llm` and redeploy. This value is public; the key is not.

How it stays safe:

- The key is read only inside the serverless function and is never in the browser bundle.
- The function and the browser both validate the JSON strictly: a summary must have 3 to 5 lines, each citing at least one existing item id; a parsed question may only use the known filters and values.
- On any error, timeout (8 s), or invalid output the app uses the rule-based result, so the UI never breaks. The UI shows "AI summary" either way.
- Only the active mock items (title, ref, owner id, priority, status, why-ranked text, body) are sent to the model.

Cost and abuse: the endpoint has no login, so anyone who finds the URL can trigger calls that use your key. Set a spending limit on the key, or leave LLM mode off for public demos. Netlify is not wired for this (the function uses the Vercel handler shape).

**The live demo uses rule-based mode** unless you set the variables above. Copy `.env.example` to `.env.local` to try it locally with `vercel dev`.

## Known limitations

Mock data only, no real integrations, no write-back to source tools, no login or accounts. Times are relative to when the app loads.

## Where AI was used

See [docs/AI_LOG.md](docs/AI_LOG.md).
