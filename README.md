# WorkRadar

WorkRadar is a single AI-ranked view of what a manager's team did, what is stuck and what needs the manager today, built from the tools the team already works in (Slack, Jira, GitHub, Email). The MVP runs on mock data for one manager, Pragya Bharti, who runs the Checkout team (9 reports). The core loop is **see, understand, act**: read a cited summary, scan a ranked feed with a reason for each rank, open an item, then Assign, Mark done or Snooze. Nothing is written back to the source tools.

## Screenshots

_Add screenshots here: Dashboard, Priority feed, Item detail, Search._

## Features (mapped to the PRD)

- **Dashboard**: headline answer, cited AI summary, four tiles (Needs attention, Top work today, Who is blocked, What happened).
- **Priority feed**: Urgent / Today / FYI tiers, a "Why ranked" line on every row, tab and source filters.
- **Item detail**: AI context with source chips, timeline across sources, linked items, people involved.
- **Natural-language search**: questions become editable filter chips, with a one-line answer.
- **Actions**: Assign, Snooze, Mark done, Undo; persisted in `localStorage`.
- **Empty, loading and error states**, reachable from the Demo panel.
- Dark theme by default, light theme toggle.

## Run

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # vitest: ranking, summary, search parser
npm run build
```

## Deploy

- **Vercel**: import the repo, framework preset Vite. `vercel.json` rewrites all routes to `index.html`.
- **Netlify**: build command `npm run build`, publish directory `dist`. `public/_redirects` handles the SPA rewrite.

## Demo script (2 minutes)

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
- **Optional LLM hook** (`src/logic/llm.ts`): off by default. If `VITE_LLM_ENDPOINT` is set it POSTs to that endpoint and falls back to the rules on any error or invalid line. No serverless function is included in this repo, so **the demo runs in rule-based mode**.

## Known limitations

Mock data only, no real integrations, no write-back to source tools, no login or accounts. Times are relative to when the app loads.

## Where AI was used

See [docs/AI_LOG.md](docs/AI_LOG.md).
