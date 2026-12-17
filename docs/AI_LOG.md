# AI workflow log

Tool: Claude Code (Claude Sonnet 5.5) in VS Code, with Claude in Chrome for browser checks
Spec given to the AI: BUILD_PROMPT.md (written with Claude from the PRD and UX designs)

One entry per prompt. "What I changed by hand" is left for the author to fill in: the AI cannot know what was edited outside the session.

## Prompt 0: Whole spec in one go (2026-12-16)
- Prompt: the full Part A specification pasted with no other instruction (the one-shot route).
- What the AI generated: the whole MVP. Vite + React + TypeScript project, Tailwind v4 tokens, sidebar shell and routes, mock data (30 items, 17 people), ranking, summary, dashboard selectors, search parser and search, store with Undo and persistence, Dashboard, Feed, Item detail, Search, Snoozed, Demo panel, Toast, 15 vitest tests, README and a first AI log.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: Node was not installed and Homebrew began compiling dependencies from source; a prebuilt Node was used instead. A type clash from two copies of Vite was fixed by moving test config into `vitest.config.ts`. One parser test assumed the wrong filter order.
- Trade-off or decision: ranking, summary and question parsing are rule-based, not an LLM, so the demo is reliable and every summary line is cited. Extra optional item fields (`whyHint`, `gist`, `waitingOn`) were added so the "why ranked" and summary text match the spec exactly. Part B recommends the staged route; this entry records that the one-shot route was tried first.

## Prompt 1 / Step 1: Scaffold and app shell (2026-12-16)
- Prompt: "Read BUILD_PROMPT.md fully. Do Step 1 only. Create a Vite + React + TypeScript app ... app shell ... Do not build any features yet."
- What the AI generated: nothing new; the shell already existed from Prompt 0, and stripping the app back to placeholders would have deleted working code. It checked the Step 1 criteria instead: dark by default, toggle saved in `wr-theme` and surviving a refresh, nav and routes working.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: none.
- Trade-off or decision: kept the full app rather than resetting to Step 1.

## Git: init, commit "step 1", push (2026-12-17)
- Prompt: "git init and commit this as step 1 ... to https://github.com/pragyz/WorkRadar"
- What the AI generated: a commit `step 1: scaffold and app shell` and a merge with the remote's README-only initial commit, pushed to `main`.
- Bugs found and how they were fixed: a git repo already existed with `origin` pointing at a different URL (`.../wor.git`), so nothing was committed on the first try. `origin` was reset to the URL given, and `*.tsbuildinfo` was added to `.gitignore`. The push was rejected because the remote already had a commit, so it was merged (keeping the local README) instead of force-pushed.
- Trade-off or decision: merge, not force-push, to keep the remote's history.

## Prompt 2 / Step 2: Types and mock data (2026-12-17)
- Prompt: "Read A4 and A5. Do Step 2 only. ... Add a vitest test: 30 items, every linkedId and ownerId exists, every item has a timeline. Temporarily render a plain table of all items on the Dashboard."
- What the AI generated: `src/data/__tests__/data.test.ts` (6 tests: 30 unique items, 17 people with 9 reportees, every link, owner, reporter and actor exists, timelines 1 to 5 events newest first, hero context present, 3 pre-snoozed). Types, clock, people and items already existed.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: none.
- Trade-off or decision: did not replace the Dashboard with a temporary table (the real Dashboard already exists); the feed lists the items instead. Allowed up to 5 timeline events (A4) because the hero item has 5, although the step text says 1 to 3.

## Prompt 3 / Step 3: Ranking and store (2026-12-17)
- Prompt: "Read A7.3 and A7.6. Do Step 3 only. Implement rank.ts ... tests ... store.tsx ... useItems() ... Toast ... Replace the temporary table with a ranked table."
- What the AI generated: a `useItems()` hook (ranked items, active, snoozed, byId, people lookup) and a test that puts every hero item in its expected tier. Ranking, store, Toast and the why-line tests already existed.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: none.
- Trade-off or decision: no temporary ranked table; the Priority feed already shows tier, title and why in ranked order.

## Prompt 4 / Step 4: Dashboard (2026-12-17)
- Prompt: "Read A6, A7.1, A7.2. Do Step 4 only. Build the Dashboard ... Add vitest tests for buildSummary."
- What the AI generated: `src/logic/__tests__/dashboard.test.ts` (summary has 3 to 5 cited lines even when everything is done; tiles show 2 urgent, 3 blocked people, 4 top-work; marking PAY-482 done updates tiles and headline). Checked the A7.1 accept list in the browser.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: none.
- Trade-off or decision: the Top work today tile shows 3 rows but counts 4 (spec: up to 3 rows); the fourth, PAY-475, is under View all.

## Prompt 5 / Step 5: Feed and Snoozed (2026-12-17)
- Prompt: "Read A7.3 and A7.6. Do Step 5 only. Build the Priority feed ... Snoozed page ... menus work with the keyboard."
- What the AI generated: no code; ran the A7.3 and A7.6 accept lists in the browser (tab counts, Urgent order, why lines, Mark done and Undo, Snooze menu, Esc, persistence, Reset, "all caught up").
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: none. Two of my test scripts had their output blocked by the tool's filter (it flagged URL query strings); re-run without printing them.
- Trade-off or decision: none.

## Prompt 5b: Extra browser checks (2026-12-17)
- Prompt: "check these in the browser: Assign from the feed, arrow-key navigation, 'Show all items' empty state, tab plus source chip, Unsnooze, detail-page snooze, mark done and undo."
- What the AI generated: no code; all six checks passed.
- Bugs found and how they were fixed: none.
- Trade-off or decision: none.

## Prompt 6 / Step 6: Item detail (2026-12-17)
- Prompt: "Read A7.4. Do Step 6 only. Build the Item detail page ..."
- What the AI generated: two small fixes. The header no longer shows both "Blocked 2 days" and a plain "Blocked" badge. Items with no linked items say "Generated from this item." instead of "0 linked items". Checked PAY-482 against the A7.4 accept list and read generated context on four other items.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: see above.
- Trade-off or decision: none.

## Prompt 7 / Step 7: Search (2026-12-17)
- Prompt: "Read A7.5 carefully. Do Step 7 only ... tests for every example in the A7.5 Accept when list ... try 5 questions of your own and note any parser misses in the log."
- What the AI generated: tests for the remaining accept examples (finished this week, chips, removing the Topic chip, PAY-482 / PAY-999 / #1287, intents, possessives) and a keyword search that ignores filler words.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: "Anything from Acme?" returned nothing because "anything" and "from" had to match; filler words are now ignored. A "PAY-482" search matched but highlighted nothing because the ref is in the chip, not the title; the chip text is now highlighted too.
- Parser misses noted, not fixed:
  - "refund macro": "refund" becomes the Topic: Payments filter and "macro" is silently dropped, so 15 items come back.
  - "Who needs me today?": When uses `updatedAt` per spec, so PR #1287 (26 h old) is not "today".
  - "Is anything stuck in the support queue today?": same date rule; right after midnight, late-yesterday items drop out.
  - "Rohan's tickets": "tickets" is a Support-team word in the rule table, so it narrows to Support and finds nothing.
  - "Show Kabir's requests": the Person filter matches Kabir, but no item involves him.
- Trade-off or decision: kept the spec's `updatedAt` rule for "today" and "this week" rather than inventing a different one.

## Prompt 9 / Step 9: Quality pass (2026-12-17)
- Prompt: "Read A6 and A8. Do Step 9 only. Review every page against A8 ... List what you changed."
- What the AI generated: 44px tap areas on row titles and links, invisible hit areas on citation chips, sidebar secondary text switched from `--muted` (2.33:1 on the dark sidebar in light mode) to `--side-text`, and the green toast moved onto the `--ok-*` tokens.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: see above. Resizing the browser window did not change the viewport, so layouts at 390, 1024 and 1440 px were measured in same-origin iframes.
- Trade-off or decision: the two sidebar status dots and black text on the amber Retry button use plain hex/black rather than tokens (A6 has no dark-sidebar dot colours; black on the button is 6.0 to 9.0:1).

## Prompt 10 / Step 10: README and deploy instructions (2026-12-17)
- Prompt: "Read A10 and A11. Do Step 10 only. Write README.md ... Then give me step-by-step instructions to push to GitHub and deploy on Vercel (and Netlify)."
- What the AI generated: README additions (Node 18+, demo mode statement, reset tip) and written push and deploy steps. A clean copy of the project passed install, tests and build.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: none.
- Trade-off or decision: the README already covered every A10 section from Prompt 0, so it was tightened, not rewritten.

## Prompt 11 / Step 11: Optional LLM hook (2026-12-17)
- Prompt: "Read A9. Only if Steps 1-10 are done and working: add the optional LLM hook with a serverless function in api/, key server-side, strict JSON validation, fallback to the rules. The app must still work with no env vars."
- What the AI generated: `api/llm.ts` (Vercel function calling the Anthropic API), `src/logic/llmValidate.ts`, an updated `src/logic/llm.ts`, an async parse in Search that only runs when the endpoint is set, `.env.example`, 6 tests, a README section.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: `.gitignore` ignored `.env*`, which also hid `.env.example`; changed to `.env`, `.env.*` and `!.env.example`.
- Trade-off or decision: the validators exist twice (self-contained in `api/llm.ts`, and in the browser) for defence in depth. The endpoint has no login, so the README warns about key spend. Not tested against the real Anthropic API (no key); the function was run against stubbed model replies. Netlify is not wired for LLM mode.

## Prompt 12: Part C1 final checklist (2026-12-17)
- Prompt: "C1. Final test checklist (run before submitting)" (the pasted checklist).
- What the AI generated: one fix. After using Demo > "Show AI summary loading", every later Dashboard visit replayed the 3 s skeleton and kept Regenerate disabled, because the trigger counter lived in the store; the Dashboard now handles each click once. Everything else on the list was driven in the browser and passed, except: phone-width keyboard use (partial), deployed link and public repo (not done, nothing deployed).
- What I changed by hand and why: <fill in>
- Trade-off or decision: returning to the Dashboard rebuilds the summary, so the Acme line disappears on navigating back, not only on Regenerate.

## Prompt 13: This log (2026-12-17)
- Prompt: "C2. AI log template ... Keep one entry per prompt."
- What the AI generated: this restructured log, one entry per prompt in the C2 template.
- What I changed by hand and why: <fill in>
