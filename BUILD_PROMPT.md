# WorkRadar MVP: build prompt for VS Code

> **How to use this file**
> 1. Create an empty folder, open it in VS Code, and save this file in it as `BUILD_PROMPT.md`.
> 2. Open your AI coding assistant (Copilot Chat in Agent mode, Claude Code, Cursor or similar).
> 3. Paste the prompts in **Part B** one at a time, in order (recommended), or use the single All-in-one prompt at the start of Part B. Each one tells the assistant to read this file first. Wait for each step to finish, run the app, tick its checks, and commit before you paste the next one.
> 4. Keep a log of every prompt you send and every change you make by hand in `docs/AI_LOG.md` (template in Part C). You need it for the AI Workflow document (15% of the grade).
>
> **Sources of truth:** the WorkRadar PRD (`WorkRadar_PRD.pdf`), the UX design notes (https://claude.ai/artifact/96fyudLrE155bdQFUhsVhJ) and the high-fidelity screens (https://claude.ai/artifact/5vJqtE6wz183HMoyeeMPAo). Where this file and those differ, the PRD wins on scope and the screens win on look.

---

# Part A: Specification (the assistant reads this)

## A1. Product in one paragraph

WorkRadar is a single AI-ranked view of what a manager's team did, what is stuck and what needs the manager today, built from the tools the team already works in (Slack, Jira, GitHub, Email). It serves any manager with reportees, not only engineering. The MVP uses mock data for one manager, **Pragya Bharti**, who runs the **Checkout team** (9 reports: 5 engineering, 4 support). The core loop is **see, understand, act**: read a cited AI summary, scan a ranked feed with a reason for each rank, open an item, then Assign, Mark Done or Snooze inside WorkRadar. Nothing is written back to the source tools.

**Hypothesis the MVP tests:** if managers get an AI-ranked feed and summary of their team's work in one place, they will act on blockers sooner and spend less time gathering status. **North Star:** Weekly Actioned Managers (managers who take at least one Assign, Done or Snooze action on 3+ days a week).

**Non-goals (do not build):** real integrations or OAuth, writing back to source tools, individual performance scores or productivity rankings, director rollups, mobile app, notifications, a chat assistant, user accounts or login.

## A2. Tech stack (keep it simple)

| Concern | Choice |
|---|---|
| Build | Vite + React + TypeScript (`npm create vite@latest workradar -- --template react-ts`) |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite`, colours as CSS variables (A6) |
| Routing | `react-router@7` (`BrowserRouter`, `Routes`, `Route`, imported from `react-router`) |
| State | React Context + `useReducer`, persisted to `localStorage` |
| Icons | `lucide-react` |
| Fonts | Google Fonts: Inter (400, 500, 600, 700) and Space Grotesk (500, 600, 700) |
| Tests | `vitest` for the ranking, summary and search-parser logic |
| Data | Local TypeScript mock data, no backend, no API keys needed |
| Deploy | Vercel or Netlify (static build, SPA rewrite to `index.html`) |

No UI kit. No backend. The app must run with `npm install && npm run dev` and nothing else.

## A3. Folder structure

```
workradar/
  BUILD_PROMPT.md
  README.md
  docs/AI_LOG.md
  index.html
  vercel.json                 # SPA rewrite
  public/_redirects           # Netlify SPA rewrite: /*  /index.html  200
  src/
    main.tsx
    App.tsx                   # routes + layout
    index.css                 # Tailwind import + theme tokens
    types.ts                  # data model (A4)
    data/
      people.ts               # team + external people
      items.ts                # ~30 mock work items (A5)
      clock.ts                # NOW + relative time helpers
    logic/
      rank.ts                 # priority + "why ranked" (A7.3)
      summary.ts              # AI daily summary, rule-based (A7.2)
      dashboard.ts            # tile selectors (A7.1)
      searchParser.ts         # natural-language query -> filters (A7.5)
      search.ts               # apply filters + keyword match + answer line
      llm.ts                  # optional LLM hook, off by default (A9)
      __tests__/              # vitest tests
    state/
      store.tsx               # context, reducer, actions, undo, persistence
    components/
      Sidebar.tsx  ThemeToggle.tsx  PriorityBadge.tsx  StatusBadge.tsx
      SourceChip.tsx  Avatar.tsx  ItemRow.tsx  ActionBar.tsx
      AssignMenu.tsx  SnoozeMenu.tsx  Toast.tsx  EmptyState.tsx
      ErrorBanner.tsx  Skeleton.tsx  DemoPanel.tsx
    pages/
      Dashboard.tsx  Feed.tsx  ItemDetail.tsx  Search.tsx  Snoozed.tsx  NotFound.tsx
```

## A4. Data model (`src/types.ts`)

```ts
export type Source = 'slack' | 'jira' | 'github' | 'email';
export type Priority = 'urgent' | 'today' | 'fyi';
export type Status = 'open' | 'in_progress' | 'blocked' | 'done';
export type Team = 'Engineering' | 'Support' | 'External';
export type Topic = 'Payments' | 'Release 4.12' | 'Support queue' | 'Checkout app' | 'Team admin';

export interface Person {
  id: string;            // 'rohan'
  name: string;          // 'Rohan Mehta'
  initials: string;      // 'RM'
  role: string;          // 'Backend engineer'
  team: Team;
  isManager?: boolean;   // true only for Pragya
  isReport?: boolean;    // true for the 9 reports
}

export interface TimelineEvent {
  at: string;            // ISO time
  source: Source;
  actorId: string;       // person id
  text: string;          // 'requested read access to refunds-db to reproduce the bug.'
}

export interface Signals {
  sourcePriority?: 'P1' | 'P2' | 'P3';
  blocked?: boolean;
  blockedReason?: string;        // 'Needs read access to refunds-db from Infra'
  blockedSince?: string;         // ISO
  waitingOnManager?: boolean;    // review, approval or decision requested from Pragya
  mentionsManager?: boolean;     // @Pragya in the item
  asksQuestion?: boolean;        // the mention asks for a decision
  customerEscalation?: boolean;
  slaAt?: string;                // ISO, customer SLA deadline
  dueAt?: string;                // ISO
  replies?: number;
  noReplySince?: string;         // ISO, request with no answer
  subtasks?: { done: number; total: number };
}

export interface WorkItem {
  id: string;                    // 'it-01'
  source: Source;
  ref: string;                   // 'PAY-482', 'PR #1287', '#checkout-support', 'Acme Corp'
  title: string;
  body: string;                  // 1-3 sentences, shown on the detail page
  url: string;                   // fake deep link, e.g. 'https://jira.example.com/browse/PAY-482'
  ownerId: string;
  reporterId?: string;
  team: Team;
  topic: Topic;
  status: Status;                // status in WorkRadar
  sourceStatus: string;          // label from the source tool: 'In progress', 'Draft', 'Merged'
  createdAt: string;
  updatedAt: string;
  signals: Signals;
  linkedIds: string[];
  timeline: TimelineEvent[];     // newest first, 1-5 events
  aiContext?: string;            // optional hand-written context (hero items)
  suggestedNext?: string;        // optional next step
}

// User actions live in the store, layered over the mock data (never mutate items.ts)
export interface ItemOverride {
  status?: Status;               // 'done' after Mark done
  ownerId?: string;              // after Assign
  snoozedUntil?: string;         // ISO, hidden from feed until then
  actedAt?: string;
}

export interface RankedItem extends WorkItem {
  priority: Priority;
  score: number;                 // sort key inside a tier, higher first
  why: string;                   // 'P1, labelled Blocked for 2 days, linked to the Acme Corp escalation'
}
```

## A5. Mock data

### A5.1 Clock

All times are **relative to when the app loads**, so the demo always looks like "this morning". In `src/data/clock.ts`:

```ts
export const NOW = new Date();
export const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
export const hoursFromNow = (h: number) => new Date(NOW.getTime() + h * 3_600_000).toISOString();
export const todayAt = (hh: number, mm = 0) => { const d = new Date(NOW); d.setHours(hh, mm, 0, 0); return d.toISOString(); };
// plus formatAge(iso) -> '40m', '26h', '2 days', 'Yesterday'; formatTime(iso) -> '12:00'; formatDue(iso) -> 'Due today', 'In 3h'
```

The SLA for Acme Corp is `hoursFromNow(3)`. The header date is today's real date.

### A5.2 People (`src/data/people.ts`)

| id | Name | Role | Team | Flags |
|---|---|---|---|---|
| pragya | Pragya Bharti | Engineering Manager, Checkout | Engineering | isManager (the user) |
| rohan | Rohan Mehta | Backend engineer | Engineering | isReport |
| sana | Sana Khan | Backend engineer | Engineering | isReport |
| vikram | Vikram Nair | Senior engineer | Engineering | isReport |
| arjun | Arjun Gupta | Frontend engineer | Engineering | isReport |
| divya | Divya Menon | QA engineer | Engineering | isReport |
| priya | Priya Shah | Support Tier-2 | Support | isReport |
| neha | Neha Joshi | Support lead | Support | isReport |
| meera | Meera Iyer | Support Tier-1 | Support | isReport |
| farhan | Farhan Ali | Support Tier-1 | Support | isReport |
| kabir | Kabir Bose | Infra lead, other team | External | |
| acme | Acme Corp | Customer | External | |
| zenith | Zenith Ltd | Customer | External | |
| brightline | Brightline Foods | Customer | External | |
| finance | Finance team | Finance | External | |
| hr | People team | HR | External | |
| vendor | PayGate Support | Payments vendor | External | |

The Assign menu lists the 9 reports plus Pragya ("Me") and Kabir.

### A5.3 Work items (`src/data/items.ts`), 30 items

Ages are hours before NOW. "Linked" uses item ids. Write a realistic one to three sentence `body` and one to three `timeline` events for every item (newest first), consistent with the table. `url` is a fake link on `example.com` for the source.

| id | Source | Ref | Title | Owner | Team / Topic | Status (source status) | Key signals | Linked | Age |
|---|---|---|---|---|---|---|---|---|---|
| it-01 | jira | PAY-482 | Refund API returns 500 for UPI refunds | rohan (reporter priya) | Eng / Payments | blocked (In progress) | P1, blocked, blockedReason "Needs read access to refunds-db from Infra", blockedSince 50h | it-02, it-03, it-04, it-05 | created 50h, updated 48h |
| it-02 | email | Acme Corp | Escalation: Acme Corp UPI refunds failing since Monday | priya | Support / Payments | open (Awaiting reply) | customerEscalation, slaAt +3h, replies 4 | it-01, it-24 | 26h, updated 0.4h |
| it-03 | slack | #infra-requests | Access request: refunds-db read for Rohan | rohan | Eng / Payments | open (No reply) | noReplySince 50h | it-01 | 50h |
| it-04 | github | PR #1291 | Fix UPI refund status mapping | rohan | Eng / Payments | in_progress (Draft) | none | it-01 | 22h |
| it-05 | email | Zenith Ltd | Zenith Ltd: customer charged twice on card | priya | Support / Payments | blocked (Awaiting fix) | customerEscalation, blocked, blockedReason "Waiting on the PAY-482 fix to reply", blockedSince 0.8h | it-01 | 0.8h |
| it-06 | github | PR #1287 | Add retry to payment webhook | sana | Eng / Payments | blocked (Review requested) | waitingOnManager, blocked, blockedReason "Needs your review (last required reviewer)", blockedSince 26h | it-21 | 26h |
| it-07 | slack | #checkout-support | Neha: can we pull one Tier-1 agent into the queue this afternoon? | neha | Support / Support queue | open | mentionsManager, asksQuestion, waitingOnManager; body says queue is at 46, double the usual | none | 0.7h |
| it-08 | jira | PAY-475 | Release 4.12 checklist | pragya | Eng / Release 4.12 | in_progress (In progress) | dueAt todayAt(18), subtasks 4 of 6 done | it-06, it-16 | 72h |
| it-09 | github | PR #1279 | Card tokenization cleanup merged | vikram | Eng / Payments | done (Merged) | none | none | 15h |
| it-10 | slack | #support-team | Weekend ticket backlog cleared, CSAT 4.6 | meera | Support / Support queue | done | none | none | 16h |
| it-11 | email | Finance | November refunds report is ready | finance | External / Payments | open (Shared with you) | none | none | 18h |
| it-12 | jira | PAY-470 | Saved cards moved to Done | arjun | Eng / Checkout app | done (Done) | none | none | 17h |
| it-13 | jira | SUP-219 | Bulk refund tool times out for agents | meera | Support / Payments | open (To do) | P2 | it-01 | 20h |
| it-14 | github | PR #1293 | Checkout page: show UPI refund status | arjun | Eng / Checkout app | open (Review requested from Vikram) | none | it-01 | 5h |
| it-15 | jira | PAY-486 | Flaky test: payment webhook integration | divya | Eng / Release 4.12 | open (To do) | P3 | it-06 | 30h |
| it-16 | slack | #checkout-eng | Divya: staging back up, QA for 4.12 resumed | divya | Eng / Release 4.12 | done | none | it-08 | 2h |
| it-17 | jira | SUP-221 | Agents need a macro for UPI refund delays | farhan | Support / Support queue | open (To do) | P3 | it-01 | 4h |
| it-18 | email | PayGate Support | PayGate maintenance window Thursday 02:00 to 03:00 | vikram | Eng / Payments | open | none (pre-snoozed, see below) | none | 20h |
| it-19 | slack | DM | Farhan: can I take Friday off? Meera will cover my queue | farhan | Support / Team admin | open | mentionsManager, asksQuestion, waitingOnManager | none | 3h |
| it-20 | email | People team | Q4 review forms due Friday | pragya | External / Team admin | open | dueAt +72h (pre-snoozed, see below) | none | 40h |
| it-21 | jira | PAY-479 | Add idempotency key to refund endpoint | sana | Eng / Payments | in_progress (In progress) | P2 | it-06 | 60h |
| it-22 | github | PR #1288 | Upgrade payments SDK to 7.2 | vikram | Eng / Payments | done (Merged) | none | none | 1h |
| it-23 | slack | #support-team | Meera shared a draft refund FAQ macro for feedback | meera | Support / Support queue | open | mentionsManager (no question) | it-17 | 6h |
| it-24 | email | Acme Corp | Acme renewal call moved to Friday 15:00 | pragya | External / Payments | open | none | it-02 | 8h |
| it-25 | jira | SUP-224 | Chargeback dispute: order 88213 resolved | farhan | Support / Payments | done (Done) | none | none | 19h |
| it-26 | github | PR #1285 | Remove legacy wallet code | arjun | Eng / Checkout app | done (Merged) | none | none | 21h |
| it-27 | slack | #checkout-eng | Vikram: on-call handover notes for this week | vikram | Eng / Release 4.12 | open | none | none | 10h |
| it-28 | jira | PAY-483 | UPI refund status not shown in admin panel | arjun | Eng / Payments | open (To do) | P3 | it-01 | 45h |
| it-29 | email | Brightline Foods | Brightline Foods asks for an invoice copy | farhan | Support / Support queue | open | none (pre-snoozed, see below) | none | 7h |
| it-30 | jira | PAY-488 | Investigate slow checkout on Android 14 | arjun | Eng / Checkout app | open (To do) | P2 | none | 9h |

**Pre-snoozed in the initial store state:** it-18, it-20 and it-29, each with `snoozedUntil` = tomorrow 09:00. This gives the "3 snoozed items return tomorrow at 09:00" line in the empty state.

**Hero item, written out in full** (use this exact text; follow the same shape for the others):

```ts
{
  id: 'it-01', source: 'jira', ref: 'PAY-482',
  title: 'Refund API returns 500 for UPI refunds',
  body: 'UPI refunds fail with HTTP 500 since the Monday deploy. Card refunds are unaffected. Rohan has a fix in draft PR #1291 but cannot reproduce or test without read access to refunds-db.',
  url: 'https://jira.example.com/browse/PAY-482',
  ownerId: 'rohan', reporterId: 'priya', team: 'Engineering', topic: 'Payments',
  status: 'blocked', sourceStatus: 'In progress',
  createdAt: hoursAgo(50), updatedAt: hoursAgo(48),
  signals: { sourcePriority: 'P1', blocked: true, blockedReason: 'Needs read access to refunds-db from Infra', blockedSince: hoursAgo(50) },
  linkedIds: ['it-02', 'it-03', 'it-04', 'it-05'],
  timeline: [
    { at: hoursAgo(0.4), source: 'email', actorId: 'acme', text: 'asked for an ETA again and copied their account director.' },
    { at: hoursAgo(22), source: 'github', actorId: 'rohan', text: 'opened draft PR #1291 with the status-mapping fix.' },
    { at: hoursAgo(24), source: 'slack', actorId: 'rohan', text: 'followed up in #infra-requests; no reply yet.' },
    { at: hoursAgo(50), source: 'slack', actorId: 'rohan', text: 'requested read access to refunds-db to reproduce the bug.' },
    { at: hoursAgo(50), source: 'jira', actorId: 'priya', text: 'created PAY-482 from the Acme ticket and set P1.' },
  ],
  aiContext: 'Rohan has the fix ready but cannot test it without read access to the refunds database, requested from Infra 2 days ago [it-03]. The same bug is behind the Acme Corp escalation, whose SLA breaches at {slaTime} [it-02].',
  suggestedNext: 'Ask Kabir (Infra lead) to approve the access request, then tell Priya when to expect the fix.',
}
```

In `aiContext`, `[it-xx]` markers render as clickable source chips (Slack, Email, ...) that open that item, and `{slaTime}` is replaced with the formatted SLA time. Also write `aiContext` and `suggestedNext` for it-02, it-06 and it-07. Other items use the generated context in A7.4.

## A6. Visual design (match the screens)

- **Fonts:** Space Grotesk for headings (600 to 700), Inter for everything else (400 to 600).
- **Sizes:** H1 32px, section titles 17 to 20px, body 14 to 15px, meta 13px. Buttons, menu items and list rows at least 44px tall.
- **Shape:** cards with a 1px border, radius 12 to 14px, no heavy shadows; buttons radius 10px; chips are pills.
- **Layout:** fixed left sidebar (240px) with logo "WorkRadar", nav (Dashboard, Priority feed with a count of urgent items, Search, Snoozed), a "Sources" list with sync age (Slack 2m, Jira 2m, GitHub 3m, Email 5m, green dot, red dot when failed), the theme toggle, and the user card "PB · Pragya Bharti · Checkout team · 9 reports". Main content max width about 1200px. Below 900px the sidebar becomes a top bar and grids stack to one column.
- **Colour means priority only:** Urgent red, Today blue, Blocked amber, FYI grey, success green. Source chips are neutral grey with the source icon and name. Every badge has a text label, never colour alone.
- **Accent** (primary buttons, links, AI elements): `--btn` and `--link`.
- **Dark theme is the default.** A "Light mode / Dark mode" toggle in the sidebar switches the `dark` class on `<html>` and is saved in `localStorage` (`wr-theme`).

Put these tokens in `src/index.css` exactly:

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

:root {
  --bg:#F5F6F8; --card:#FFFFFF; --text:#101828; --text-b:#1D2939; --text2:#344054; --muted:#475467;
  --line:#E4E7EC; --line2:#D0D5DD; --line-soft:#F2F4F7; --chip:#EAECF0; --hover:#F8F9FB;
  --link:#2B4FD8; --link-h:#1E3AA8; --btn:#2B4FD8; --tint:#EEF2FF; --tint-line:#C7D2FE;
  --u-fg:#B42318; --u-bg:#FEE4E2; --t-fg:#1849A9; --t-bg:#DBEAFE; --b-fg:#93370D; --b-bg:#FEF0C7;
  --ok-fg:#05603A; --ok-bg:#ECFDF3; --ok-line:#ABEFC6; --ok-chip:#DCFAE6;
  --w-bg:#FFFAEB; --w-line:#FEC84B; --w-fg:#7A2E0E; --w-btn:#DC6803; --w-icon:#B54708;
  --side:#14171F; --side-act:#2A3042; --side-text:#C9CED8; --toast:#14171F; --toast2:#2A3042; --shadow:rgba(16,24,40,0.16);
}
.dark {
  --bg:#0D0F14; --card:#161920; --text:#F2F4F7; --text-b:#E4E7EC; --text2:#D0D5DD; --muted:#A3ABBA;
  --line:#262A34; --line2:#3A404D; --line-soft:#20242C; --chip:#272C37; --hover:#1C2028;
  --link:#A9B8FF; --link-h:#C9D3FF; --btn:#3B5BDB; --tint:#1C2346; --tint-line:#35418A;
  --u-fg:#FFB3AA; --u-bg:#4C1914; --t-fg:#A9C9FF; --t-bg:#142A4F; --b-fg:#FDD36B; --b-bg:#3D2808;
  --ok-fg:#75E0A7; --ok-bg:#0C2A1C; --ok-line:#1E5A3C; --ok-chip:#123D27;
  --w-bg:#2A1F08; --w-line:#6B4E0E; --w-fg:#FEDF89; --w-btn:#F79009; --w-icon:#F79009;
  --side:#08090C; --side-act:#232836; --side-text:#C9CED8; --toast:#2A2F3A; --toast2:#3A404D; --shadow:rgba(0,0,0,0.5);
  color-scheme: dark;
}
@theme inline {
  --color-bg: var(--bg); --color-card: var(--card); --color-text: var(--text); --color-text2: var(--text2);
  --color-muted: var(--muted); --color-line: var(--line); --color-line2: var(--line2); --color-chip: var(--chip);
  --color-hover: var(--hover); --color-link: var(--link); --color-btn: var(--btn); --color-tint: var(--tint);
  --color-urgent: var(--u-fg); --color-urgent-bg: var(--u-bg); --color-today: var(--t-fg); --color-today-bg: var(--t-bg);
  --color-blocked: var(--b-fg); --color-blocked-bg: var(--b-bg); --color-ok: var(--ok-fg); --color-ok-bg: var(--ok-bg);
  --color-warn-bg: var(--w-bg); --color-warn-line: var(--w-line); --color-warn: var(--w-fg);
  --color-side: var(--side); --color-side-act: var(--side-act);
  --font-sans: Inter, system-ui, sans-serif; --font-display: "Space Grotesk", system-ui, sans-serif;
}
body { background: var(--bg); color: var(--text); font-family: var(--font-sans); }
```

So classes like `bg-card text-text border-line text-urgent bg-urgent-bg font-display` work in both themes. Add an inline script in `index.html` that sets the `dark` class before React loads (default dark unless `localStorage['wr-theme'] === 'light'`) so there is no flash.

## A7. Features and acceptance criteria

Everything below reads from one derived list: mock items, plus store overrides, ranked by `rank.ts`. An item is **active** when its status is not `done` and it is not snoozed (`snoozedUntil` is in the future).

### A7.1 Dashboard (`/`)

- Header: today's date ("Tuesday, 16 December"), "updated HH:MM from 4 sources", greeting "Good morning, Pragya" (afternoon / evening by the clock).
- **Headline answer** under the greeting, generated: "{n} urgent items and {m} blocked people need you before your 10:00 standup. Start with the urgent items" (the last part links to `/feed?tab=urgent`). If nothing is urgent: "Nothing urgent. {m} people are blocked." If neither: "All clear. Nothing needs you right now."
- Search box with placeholder "Search tickets, threads, PRs, people", showing a `/` key hint; `/` focuses it from anywhere; Enter goes to `/search?q=...`.
- **AI summary card** (A7.2) at the top, full width.
- **Four tiles** in a 2 x 2 grid, each with a title, a count badge in its priority colour, up to 3 rows (avatar initials, title, meta line, source chip) and "View all":
  1. **Needs attention** (red): active items with priority `urgent`. Count "2 urgent". View all opens `/feed?tab=urgent`.
  2. **Top work today** (blue): active `today` items that are waiting on Pragya, mention her with a question, or are due today, sorted by score. Count = number. View all opens `/feed?tab=today`.
  3. **Who is blocked** (amber): one row per person who owns at least one active blocked item, showing "Name, Role", the blocker reason and how long ("Needs DB access from Infra · 2 days"). Count "3 people". View all opens `/search?q=who is blocked`.
  4. **What happened** (grey): items with status `done` or updated in the last 24h with source status Merged/Done, newest first, including items Pragya marked done in this session. Count "{n} updates". View all opens `/search?q=what did the team finish this week`.
- Each row is a link to `/items/:id`.

**Accept when:** with fresh data the dashboard shows 2 urgent (Acme Corp email, PAY-482), 3 blocked people (Rohan, Sana, Priya), and Top work today includes PR #1287, Neha's queue question, Farhan's day-off request and PAY-475. Marking PAY-482 done on another page updates every tile and the headline.

### A7.2 AI daily summary (`logic/summary.ts`)

- Title "Your team in the last 24 hours", an "AI summary" tag in the accent tint, sub-line "From {N} items · every line links to its source" where N = items updated in the last 24h.
- **3 to 5 lines.** Every line is `{ text: string; itemIds: string[] }` and ends in one or more clickable source chips (Email, PAY-482, PR #1287 ...) that open the item. **A line with no source item must never render.** This is the PRD's trust rule.
- MVP generation is rule-based templates over the ranked active items, in this order, skipping any whose item is done or snoozed:
  1. Customer escalation with SLA today: "Acme Corp escalated failing UPI refunds; the SLA breaches at {12:00} today and Priya is waiting on the fix to reply."
  2. Top blocked P1: "The fix is stuck: Rohan has waited {2 days} for database access from Infra on the refund API bug."
  3. Waiting on your review: "Your review is the last one needed on the webhook retry PR, open for {26 hours}."
  4. Decision asked of you: "Support queue reached 46 open tickets; Neha asked to pull one Tier-1 agent in for the afternoon."
  5. Due today plus progress: "Release 4.12 is due today with {2} of 6 checklist items open; {k} PRs merged in the last 24 hours." (cite PAY-475 and the merged PRs)
  If fewer than 3 lines qualify, fill with the most recent done items ("Vikram merged the payments SDK upgrade.").
- Shows a skeleton for 600ms with "Reading {N} items from 4 sources…" on first load and on "Regenerate".
- A small footer: "AI generated. Check sources before acting."
- `summary.ts` exports `buildSummary(items): SummaryLine[]` so it can be swapped for the LLM hook (A9).

**Accept when:** every line has at least one chip; clicking a chip opens the right item; marking the Acme email done and pressing Regenerate removes line 1 and the summary still has 3 to 5 lines.

### A7.3 Priority feed (`/feed`) and ranking (`logic/rank.ts`)

**Ranking rules** (pure function `rankItem(item, now): RankedItem`). The first tier that matches wins.

- **Urgent** if any: customer escalation with `slaAt` within 24h; `P1` and (blocked or no update for 48h+).
- **Today** if any: `waitingOnManager`; `mentionsManager && asksQuestion`; `dueAt` today or overdue; `blocked`; `customerEscalation` (no SLA today); linked to an Urgent item with `noReplySince` older than 24h.
- **FYI** otherwise (done work, shared reports, routine tickets).

**Score** within a tier (higher first): P1 +30, P2 +10, customer escalation +25, SLA within 6h +60 (so a breaching customer SLA always sorts first), waiting on manager +20, blocked +1 per hour blocked (max 48), mention with question +10, due today +10, linked to an Urgent item +5.

**Why ranked** is built from the reasons that matched, most important first, max three, joined in a sentence. Expected results for the hero items:

| Item | Tier | Why ranked |
|---|---|---|
| Acme Corp email | Urgent | Customer escalation with SLA breach at 12:00 today; 4 replies with no resolution. |
| PAY-482 | Urgent | P1, labelled Blocked for 2 days, and linked to the Acme Corp escalation. |
| PR #1287 | Today | You are the last required reviewer; Sana cannot merge until you review. |
| Neha's Slack question | Today | Mentions you and asks for a decision; queue is at 46, double the usual. |
| PAY-475 | Today | Due today with 2 of 6 subtasks still open. |
| Infra access request | Today | Unblocks PAY-482; no reply from Infra for 2 days. |
| Finance report | FYI | Shared with you; no deadline. |

(Use per-reason phrase templates; allow an optional `whyHint` string on an item for the extra detail such as "queue is at 46".)

**Feed page:**
- Title "Priority feed", sub-line "Ranked by what needs you, not by time · {n} open items".
- Tabs All / Urgent / Today / FYI with counts (read and write `?tab=`). Source filter chips Slack / Jira / GitHub / Email (toggle, one at a time or none).
- Items grouped under "Urgent · 2", "Today · 6", "FYI · n". Each row: priority badge, title (link to detail), "Source · Ref" chip, "Owner · age", a "Why ranked: ..." line in muted text, and actions **Assign**, **Snooze**, **Mark done**. Only Urgent rows use a filled primary Mark done button; other rows use outlined buttons.
- Acting on a row removes it with a short fade and shows the toast with Undo (A7.6).
- When nothing matches: empty state "Nothing here right now. No items match this filter. Snoozed items come back at the time you chose." with "Show all items". When no active items exist at all: "You're all caught up. Nothing needs you right now. {k} snoozed items return tomorrow at 09:00." with "View snoozed items".

**Accept when:** fresh data shows exactly 2 Urgent items in the order Acme Corp email, PAY-482; every row shows a non-empty why line; tabs and source chips combine correctly; counts update after every action.

### A7.4 Item detail (`/items/:id`)

- Breadcrumb "Priority feed / PAY-482".
- Header: priority badge, "Jira · PAY-482" chip, a blocked badge "Blocked 2 days" when blocked, title in Space Grotesk, actions Assign (menu), Snooze (menu), Mark done, and "Open in Jira" (opens `url` in a new tab).
- **"Why this needs you" card** labelled "AI context": `aiContext` with inline source chips, then "Suggested next step: ...", then "Generated from {n} linked items. Check sources before acting." For items without `aiContext`, generate: "{why}. {blockedReason if any}. Linked to {titles of linked items}." and a generic next step by type (review the PR, reply to the customer, decide on the request, no action needed).
- **Timeline across sources:** the item's own timeline merged with the latest event of each linked item, newest first, each with time, source chip, actor name and text.
- **Details:** Status (source status, plus "Blocked" or WorkRadar status), Priority (P1 or tier), Owner (updates after Assign), Reporter, Created, Last update.
- **Linked items:** title + "Source · Ref · meta", each a link.
- **People involved:** avatars of owner, reporter, timeline actors.
- After an action, an inline status line replaces the action bar result area: "Assigned to Sana Khan. They will see it at the top of their feed." / "Snoozed until tomorrow (09:00). It returns to your feed then." / "Marked done. Moved out of your feed; the Jira ticket is unchanged." with Undo.
- Unknown id: "This item doesn't exist or was removed" with a link back to the feed.

**Accept when:** PAY-482 shows the AI context with two working chips, 5+ timeline events from 3+ sources, 4 linked items; Assign to Sana updates Owner instantly and Undo restores Rohan.

### A7.5 Search (`/search`) with natural-language search

The PRD made natural-language search a must-have. In the MVP the question is parsed by rules (`searchParser.ts`) into **intent + filters**, shown as **editable chips**, applied to the mock data, with a one-line answer. An optional LLM parser can replace the rules later (A9).

**Page:** title "Search", sub-line "Ask in plain words or type a keyword · Slack, Jira, GitHub and Email". A large input with an "Ask WorkRadar" button; `?q=` in the URL is kept in sync (so dashboard links work). Example chips under the input when empty: "Who is blocked on payments?", "Urgent items from support this week", "PRs waiting on my review", "What did the team finish this week?". Clicking one runs it.

**Parser** `parseQuery(q: string): { intent: 'who' | 'what' | 'count' | 'list'; filters: Filter[]; keyword?: string }` where `Filter = { key: 'status' | 'priority' | 'team' | 'topic' | 'source' | 'person' | 'when' | 'waiting'; value: string; label: string }`. Rules (case-insensitive, word boundaries):

| Words in the question | Filter |
|---|---|
| blocked, stuck, blocker, waiting on (but not "waiting on me / my") | Status: Blocked |
| done, finished, closed, merged, shipped, completed | Status: Done |
| snoozed | Status: Snoozed |
| urgent, critical, escalated, escalation | Priority: Urgent |
| support, agents, tickets, queue | Team: Support |
| engineering, eng, backend, frontend, developers, engineers, QA | Team: Engineering |
| payments, refunds, refund, checkout, billing, UPI | Topic: Payments |
| release, 4.12 | Topic: Release 4.12 |
| slack / jira / github, PR, PRs, pull request / email, mail, inbox | Source: ... |
| my review, waiting on me, waiting on my, need me, needs me, my approval (checked first) | Waiting: On you |
| today / yesterday / this week / last week | When: ... (by `updatedAt`) |
| any first or full name of a person (Rohan, Sana, Priya, Kabir...), also possessive such as "Rohan's" | Person: name (owner, reporter or timeline actor) |

Intent: starts with "who" -> who; "how many" -> count; "what/which/any" -> what; else list. If **no** filter matched, treat the whole query as a keyword (match title, ref, body, person names) and highlight the match in titles. A ref such as "PAY-482" or "#1287" matches directly.

**Chips:** a row "Understood as" with one chip per filter ("Status: Blocked ✕"). Clicking ✕ removes the filter and re-runs; clicking the chip body opens a small select to change its value; "+ Add filter" adds one. Helper text: "Remove a chip if WorkRadar got it wrong". Editing a chip does not change the typed question.

**Answer line** (card tagged "Answer · AI · from the {n} items below"), rule-based:
- who -> "{k} people: Rohan (needs DB access from Infra, PAY-482); Sana (needs your review, PR #1287); Priya (waiting on the refund API fix, Zenith Ltd)."
- count -> "{n} items, {u} urgent, {b} blocked."
- what -> "{n} items, {u} urgent, {b} blocked. Most recent: {title} ({ref})."
- keyword search shows no answer line, only "{n} keyword matches for "{q}"".

**Results:** rows with priority badge, title (match highlighted), "Source · Ref", "Person · Team · when", status badge (Open / Blocked / Done / Snoozed). Each opens the detail page. Search covers all 30 items including done and snoozed.

**No results:** "Nothing matches that question. Try removing a chip, asking more broadly, or one of the examples above. Search covers the last 30 days." with "Clear filters". For a keyword: "No results for "PAY-999". Try a teammate's name or fewer words."

**Accept when:**
- "Who is blocked on payments?" -> chips Status: Blocked, Topic: Payments; results PAY-482, PR #1287, Zenith email; the answer names Rohan, Sana, Priya.
- "Urgent items from support this week" -> Priority: Urgent, Team: Support, When: This week; result includes the Acme Corp email.
- "PRs waiting on my review" -> Source: GitHub, Waiting: On you; result PR #1287.
- "What did the team finish this week?" -> Status: Done, When: This week; returns the merged and done items.
- "PAY-482" -> keyword match, highlighted; "PAY-999" -> no results state.
- Removing the Topic chip from the first query widens the results.

### A7.6 Actions: Assign, Mark done, Snooze, Undo (`state/store.tsx`)

- Reducer actions: `assign(id, personId)`, `markDone(id)`, `snooze(id, until)`, `undo()`, `resetDemo()`. Each records the previous override for Undo.
- **Assign:** menu of people (initials, name, role); "Me" first. Toast "Assigned to {name}." The item stays in the feed with the new owner.
- **Mark done:** status `done`; item leaves the feed, moves into "What happened". Toast "Marked done: {title}…" Note in copy that the source tool is unchanged.
- **Snooze:** menu "1 hour (HH:MM)", "Tomorrow (09:00)", "Next week (Mon 09:00)". Item hides until then; shows on `/snoozed` with "Returns {when}" and an "Unsnooze" button. Snoozed items come back automatically when the time passes (check every 60s).
- **Toast:** bottom centre, dark, `role="status"`, text + **Undo** button, auto-hides after 6s. Undo restores the exact previous state.
- All overrides persist in `localStorage` (`wr-state-v1`) so a refresh keeps them. "Reset demo data" in the Demo panel clears them and restores the 3 pre-snoozed items.

**Accept when:** each action works from both the feed and the detail page, Undo works for each, a page refresh keeps the change, and Reset demo restores the starting state.

### A7.7 Empty, loading and error states

Add a **Demo panel** (a small "Demo" button at the bottom of the sidebar opening a popover) with: "Simulate GitHub failure", "Simulate 'Who is blocked' tile failure", "Show AI summary loading", "Clear the feed (mark all done)", "Reset demo data". This is how you show the states in the live demo.

- **Source failed:** amber banner at the top of Dashboard and Feed: "GitHub could not be loaded. Showing Slack, Jira and Email. PR reviews may be missing from your feed. Last good sync 07:10." with "Retry". GitHub items are hidden and the GitHub dot in the sidebar turns red. Retry shows a spinner for 1.2s, then a green toast "GitHub is back. {n} items were added to your feed."
- **Tile failed:** the Who is blocked tile shows "Couldn't load 'Who is blocked'. The rest of the dashboard still works. We'll retry every 5 minutes." with "Retry now". Other tiles keep working.
- **AI summary loading:** skeleton lines with "Reading 41 items from 4 sources…".
- **All caught up, no results, item not found:** as described in A7.3, A7.5, A7.4.
- **Errors degrade, never block:** one failure never blanks the whole page.

### A7.8 Snoozed page (`/snoozed`)

List of snoozed items with "Returns {when}" and Unsnooze. Empty: "Nothing snoozed."

## A8. Quality bar (UX 20%, MVP 30%)

- Every interactive element is a real `<button>`, `<a>` or `<input>`; visible focus ring (2px accent); keyboard works for menus (Esc closes, arrow keys move).
- Text contrast meets WCAG AA in both themes (the tokens already do; do not invent new colours).
- No console errors or TypeScript errors; `npm run build` passes.
- Layout works at 1440px, 1024px and 390px wide.
- Copy is plain and calm; no lorem ipsum anywhere.
- Page title per route ("Dashboard · WorkRadar").

## A9. Optional LLM hook (only after everything else works)

`logic/llm.ts` exports `summarize(items)` and `parseQuestion(q)` with the same return types as the rule-based versions. By default they call the rule-based functions. If `VITE_LLM_ENDPOINT` is set, they POST to that endpoint (a serverless function on Vercel/Netlify, in `api/`) which calls an LLM with the API key kept **server-side only** (never in the browser bundle), asks for JSON in the same shape, validates it, and falls back to the rules on any error or a line without a valid item id. The UI shows "AI summary" either way. This is post-MVP in the PRD, so build it only if time allows, and say in the README which mode the live demo uses.

## A10. README content

The README must have: one-paragraph product summary; screenshot placeholders; features list mapped to the PRD; how to run (`npm install`, `npm run dev`, `npm test`, `npm run build`); how to deploy (Vercel: import repo, framework Vite; Netlify: build `npm run build`, publish `dist`); a demo script (A11); "How the AI works in the MVP" (rule-based ranking, cited summary, NL query parser, optional LLM hook); known limitations (mock data, no write-back, no auth); and a section "Where AI was used" linking to `docs/AI_LOG.md`.

## A11. Demo script (2 minutes, for the presentation)

1. Dashboard: read the headline and the cited summary; click a chip to show the source.
2. Feed: show Urgent first, read one "Why ranked" line.
3. Open PAY-482: AI context, timeline across Slack, Jira, GitHub and Email.
4. Assign to Sana, Undo; Snooze 1 hour; Mark done the Acme email; back to the dashboard to show tiles update.
5. Search: ask "Who is blocked on payments?", remove a chip, show the answer line.
6. Demo panel: simulate GitHub failure, Retry; clear the feed to show "You're all caught up".
7. Toggle light mode.

---

# Part B: Prompts to paste, one at a time

Paste each block into your assistant. After each, run `npm run dev`, check the "Check" list, and commit (`git add -A && git commit -m "step N"`). Log the prompt and any manual edits in `docs/AI_LOG.md`.

### Can I paste everything at once?

You can, but staged is better for this assignment. With one giant prompt the assistant often runs out of context partway, skips details (especially search and error states), and leaves you with one big result that is hard to debug. Staged prompts give you a working app after every step, a commit to roll back to, and a clear log of prompt, output and your edits, which is exactly what the AI Workflow document is graded on.

If you want to try the fast route anyway, use the **All-in-one prompt** below in Agent mode. If it stops early or something breaks, carry on from the matching staged prompt (for example, if search is missing, paste Prompt 7). Either way, log what happened in `docs/AI_LOG.md`, because "I tried one-shot, then switched to staged because..." is a good trade-off to write about.

### All-in-one prompt (Agent mode)

```
Read BUILD_PROMPT.md fully. It is the complete specification. Build the whole WorkRadar MVP
in the current folder by working through Steps 1 to 10 of Part B in order (skip the optional
Step 11). For each step:
  1. Do exactly what that step's prompt says, following Part A.
  2. Run `npm test` and `npx tsc --noEmit` and fix every failure before moving on.
  3. Run `git add -A && git commit -m "step N: <name>"`.
  4. Append an entry for the step to docs/AI_LOG.md (template in Part C2) listing the files you
     created and any decision you made that the spec did not cover.
Do not skip or simplify any feature in A7. Do not invent colours outside A6. Use only the mock
data in A5. If you are unsure, follow the PRD-based spec rather than guessing.
When all steps are done, run `npm run build`, then go through the C1 checklist item by item
and report each one as PASS or FAIL with a one-line reason, and list anything you could not finish.
```

### Prompt 1: Scaffold

```
Read BUILD_PROMPT.md fully. It is the specification for this project. Do Step 1 only.
Create a Vite + React + TypeScript app in the current folder (not a subfolder) per section A2.
Install tailwindcss and @tailwindcss/vite, react-router@7, lucide-react, and vitest.
Set up Tailwind v4 with the exact tokens from A6 in src/index.css, the Google Fonts link and the
no-flash dark-mode script in index.html. Create the folder structure from A3 with empty placeholder
files. Build the app shell: Sidebar (A6) with nav links Dashboard, Priority feed, Search, Snoozed,
the Sources list, the theme toggle (dark by default, saved in localStorage 'wr-theme') and the user card,
plus routes for /, /feed, /items/:id, /search, /snoozed and a NotFound page, each showing its title.
Add vercel.json and public/_redirects for SPA routing, a .gitignore, and docs/AI_LOG.md with the
template from Part C. Do not build any features yet. Tell me the commands to run.
```
**Check:** app runs, dark by default, toggle switches to light and survives a refresh, all nav links work.

### Prompt 2: Data model and mock data

```
Read BUILD_PROMPT.md sections A4 and A5. Do Step 2 only.
Create src/types.ts exactly as in A4, src/data/clock.ts (A5.1) with formatting helpers,
src/data/people.ts (A5.2) and src/data/items.ts with all 30 items from the table in A5.3.
Use the hero item it-01 exactly as written. Write realistic bodies and 1-3 timeline events per item,
consistent with the table, and aiContext/suggestedNext for it-02, it-06 and it-07.
All times must use hoursAgo/hoursFromNow/todayAt so the demo always looks like this morning.
Add a vitest test that checks: 30 items, every linkedId and ownerId exists, every item has a timeline.
Temporarily render a plain table of all items on the Dashboard so I can eyeball them.
```
**Check:** `npm test` passes; table shows 30 rows with sensible times.

### Prompt 3: Ranking and store

```
Read BUILD_PROMPT.md sections A7.3 (ranking rules) and A7.6. Do Step 3 only.
Implement src/logic/rank.ts as a pure function with the tiers, score and "why ranked" text in A7.3.
Add vitest tests asserting the expected tiers and why lines for the hero items in the A7.3 table,
and that exactly 2 items are Urgent with fresh data, ordered Acme Corp email then PAY-482.
Implement src/state/store.tsx: context + useReducer with assign, markDone, snooze, undo, resetDemo,
overrides persisted to localStorage 'wr-state-v1', the 3 pre-snoozed items from A5.3, a 60-second
timer that un-snoozes items whose time has passed, and a hook useItems() that returns ranked items
with overrides applied plus helpers (active items, snoozed items, people lookup).
Add the Toast component with Undo (A7.6). Replace the temporary table with a ranked table
(tier, title, why) so I can check the order.
```
**Check:** tests pass; order looks right; nothing visual yet beyond the table.

### Prompt 4: Dashboard and AI summary

```
Read BUILD_PROMPT.md sections A6, A7.1 and A7.2. Do Step 4 only.
Build the Dashboard page: date and sync header, greeting, generated headline answer, search box with
the "/" shortcut, the AI summary card (src/logic/summary.ts, rule-based templates, every line with
clickable source chips, 600 ms skeleton, Regenerate button, "Check sources before acting" footer),
and the four tiles from src/logic/dashboard.ts (Needs attention, Top work today, Who is blocked,
What happened) in a 2x2 grid that stacks on small screens. Use the shared components
(PriorityBadge, SourceChip, Avatar). Match the look of the UX screens: Space Grotesk headings,
cards with 1px border and 12-14px radius, colour only for priority. Add vitest tests for
buildSummary: 3 to 5 lines and every line has at least one valid item id.
```
**Check:** the A7.1 "Accept when" list; every summary chip opens an item (the detail page can still be a stub).

### Prompt 5: Priority feed and actions

```
Read BUILD_PROMPT.md sections A7.3 and A7.6. Do Step 5 only.
Build the Priority feed page: tabs All/Urgent/Today/FYI with counts synced to ?tab=, source filter
chips, grouped rows with priority badge, title link, source chip, owner and age, the "Why ranked" line,
and Assign (menu), Snooze (menu: 1 hour, Tomorrow 09:00, Next week Mon 09:00) and Mark done buttons.
Only Urgent rows get a filled Mark done button. Actions use the store, remove the row with a short fade,
and show the toast with Undo. Add both empty states from A7.3. Add the Snoozed page (A7.8).
Menus must work with the keyboard and close on Esc or outside click. Show the urgent count in the sidebar nav.
```
**Check:** the A7.3 and A7.6 "Accept when" lists from the feed.

### Prompt 6: Item detail

```
Read BUILD_PROMPT.md section A7.4. Do Step 6 only.
Build the Item detail page for /items/:id: breadcrumb, header with badges, actions (reuse the
Assign/Snooze menus), Open in source link, the "Why this needs you" AI context card with inline
[it-xx] source chips and {slaTime} replacement plus the generated fallback for other items,
timeline across sources, details, linked items, people involved, the inline status line with Undo
after an action, and the not-found state.
```
**Check:** the A7.4 "Accept when" list; open three other items to check the generated context reads well.

### Prompt 7: Search and natural-language search

```
Read BUILD_PROMPT.md section A7.5 carefully. Do Step 7 only.
Implement src/logic/searchParser.ts (parseQuery with the rule table, intent detection, person names
from people.ts, ref matching, keyword fallback) and src/logic/search.ts (apply filters, keyword match
with highlight ranges, the rule-based answer line). Write vitest tests for every example in the
A7.5 "Accept when" list first, then make them pass.
Build the Search page: input with Ask WorkRadar button synced to ?q=, example chips, the
"Understood as" chip row (remove with x, click to change value via a small select, + Add filter),
the answer card, results with status badges and highlighted matches, and both no-results states.
```
**Check:** all tests pass; try 5 questions of your own and note any parser misses in the log.

### Prompt 8: Empty, loading and error states + Demo panel

```
Read BUILD_PROMPT.md section A7.7. Do Step 8 only.
Add the Demo panel to the sidebar with the five controls. Implement the GitHub failure banner on
Dashboard and Feed (GitHub items hidden, red dot in the sidebar, Retry with 1.2 s spinner then a
success toast), the failed "Who is blocked" tile with Retry, the AI summary loading state, and the
"clear the feed" control that leads to "You're all caught up". Make sure one failure never blanks a page.
```
**Check:** each control in the Demo panel shows its state and recovers.

### Prompt 9: Polish, accessibility, responsive

```
Read BUILD_PROMPT.md sections A6 and A8. Do Step 9 only.
Review every page against A8: focus rings, keyboard use of menus, aria labels on icon buttons,
role="status" on toasts, page titles per route, 44px touch targets, both themes for contrast
(use only the A6 tokens), and layouts at 1440, 1024 and 390 px (sidebar becomes a top bar under 900 px).
Fix any TypeScript or console errors and make `npm run build` pass. List what you changed.
```
**Check:** the test checklist in Part C.

### Prompt 10: README and deploy

```
Read BUILD_PROMPT.md sections A10 and A11. Do Step 10 only.
Write README.md with every section in A10, including the demo script. Then give me step-by-step
instructions to push this repo to GitHub and deploy it on Vercel (and the Netlify alternative).
```
**Check:** a fresh clone runs with `npm install && npm run dev`; the deployed URL works on a hard refresh of `/feed` and `/items/it-01`.

### Prompt 11 (optional): LLM hook

```
Read BUILD_PROMPT.md section A9. Only if Steps 1-10 are done and working: add the optional LLM hook
with a serverless function in api/, the key kept server-side, strict JSON validation, and fallback to
the rule-based logic. The app must still work with no env vars set. Update the README.
```

---

# Part C: Checklists and log

## C1. Final test checklist (run before submitting)

- [ ] `npm install && npm run dev` works from a fresh clone; `npm test` and `npm run build` pass.
- [ ] Dark by default; light toggle works and persists.
- [ ] Dashboard: headline, 3 to 5 summary lines all with working chips, four tiles with correct counts.
- [ ] Feed: 2 Urgent on top (Acme, PAY-482), every row has a why line, tabs and source chips work.
- [ ] Assign, Snooze, Mark done work from feed and detail; Undo works; refresh keeps changes; Reset demo restores.
- [ ] Snoozed items appear on /snoozed and can be unsnoozed.
- [ ] Detail page for PAY-482: AI context chips, timeline, linked items, Open in Jira.
- [ ] Search: the 4 example questions give the expected chips and results; removing a chip widens results; "PAY-999" shows no results.
- [ ] Demo panel: GitHub failure + Retry, tile failure, summary loading, all caught up.
- [ ] Works at phone width; keyboard can reach and use every action.
- [ ] Deployed link opens for someone not logged in; GitHub repo is public or shared.

## C2. AI log template (`docs/AI_LOG.md`)

Keep one entry per prompt. This becomes the AI Workflow document (tools, prompts, generated vs modified, trade-offs).

```md
# AI workflow log

Tool: <e.g. GitHub Copilot Chat, Agent mode, model X> in VS Code
Spec given to the AI: BUILD_PROMPT.md (written with Claude from the PRD and UX designs)

## Step N: <name> (<date>)
- Prompt: <pasted or summarised>
- What the AI generated: <files, features>
- What I changed by hand and why: <e.g. reworded empty-state copy; fixed parser missing "stuck">
- Bugs found and how they were fixed: <...>
- Trade-off or decision: <e.g. kept rule-based summary instead of an LLM so the demo is reliable and every line is cited>
```
