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

## Prompt 14: Team tab (2026-12-17)
- Prompt: "i am looking for a additional tab 'Team' which shows all the reportees and work under them ... design is attached - dont exactly copy from design - just take reference from it to improve our design" (screenshot of a team-cards design).
- What the AI generated: `src/logic/team.ts` (status and summary per reportee), `src/pages/Team.tsx` (filter tabs and a card grid), a `/team` route and a sidebar link with an attention count, 7 tests, README line.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: first render had double parentheses in blocker summaries, a repeated speaker name ("Farhan: ...") in waiting-on-you summaries, and heavily truncated item titles; fixed.
- Trade-off or decision: took the card grid, status badges and one-line summaries from the reference, but left out its per-person progress bars, "tasks done" counts and brand colours. The spec lists individual performance scores and productivity rankings as non-goals, and A6 says colour means priority only. People are ordered by who needs attention, then by name. Cards use only A6 tokens and text labels.

## Prompt 15: Collapsible AI summary (2026-12-17)
- Prompt: "add a link to show more/less for AI summary - default is show more with summary collapsed so that our dashboard tiles are shown above"
- What the AI generated: a "Show more / Show less" toggle on the Dashboard summary card (`aria-expanded`, keyboard reachable). Collapsed by default.
- What I changed by hand and why: <fill in>
- Trade-off or decision: collapsed shows the first summary line (with its source chips) as a preview, not a bare title, so the trust rule (every visible line cites a source) still holds and the card is still useful. The tiles move up about 150 px. The choice is not saved; it resets to collapsed on each visit.

## Prompt 16: Done tab (2026-12-17)
- Prompt: "create one more tab that lists items that are Done. 'Done' tab on the left. probably a filter on that tab to see the done list from that date - may be a datepicker"
- What the AI generated: `src/logic/done.ts` (done list, date filter, day grouping), `src/pages/Done.tsx`, a `/done` route, a "Done" sidebar link with a count, a `reopen` store action, a `markedDone` flag on items, and 6 tests.
- What I changed by hand and why: <fill in>
- Trade-off or decision: the date picker is the browser's native date input ("Done from"), with Today / Last 7 days / All time presets, instead of a custom calendar: it is keyboard and screen-reader friendly and adds no dependency. The filter is "from this date onwards" (no end date). The list covers work done in WorkRadar and in the source tools. Added "Reopen" only for items you marked done, since reopening a ticket that was finished in Jira would contradict the source tool. Not tested: the "nothing in this range" empty state, because the picker's maximum is today and the mock data has no empty range.

## Prompt 17: Options for done items (2026-12-17)
- Prompt: "what are the options we should get when an item is Done" then "yes do it" (after the AI proposed Reopen, Open in source, a source-done hint, and hiding Assign, Snooze and Mark done).
- What the AI generated: on the item detail page, a done item now shows Reopen (only if you marked it done) and Open in source instead of Assign, Snooze and Mark done, plus a "Done {time}" line explaining who finished it. Done list rows gained an "Open in source" link.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: before this, a done item's detail page still offered Snooze and Mark done, which made no sense on finished work.
- Trade-off or decision: items finished in Jira, GitHub, Slack or Email cannot be reopened in WorkRadar, because nothing is written back to the source tools; the page tells you to reopen them there. A "follow-up reminder" for done items was proposed and left out as a new feature.

## Prompt 18: Exploratory tests for all pages (2026-12-17)
- Prompt: "create exploratory tests for all the pages - and test"
- What the AI generated: `docs/EXPLORATORY_TESTS.md` (charters and results per page), and two fixes from what the sweep found.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: (1) the not-found pages had no `h1`; `EmptyState` got a `page` prop. (2) A saved state of `{"overrides":null}` passed the type check; `load()` now rejects null and arrays. (3) Found afterwards by the user: "how many tickets Rohan has" gave 0 results because "tickets" added a Team: Support filter next to Person: Rohan; the word no longer sets a team, with a regression test. All re-checked in the browser; 53 tests, type check and build pass.
- Trade-off or decision: tests were run by hand in the browser, not automated, because the project has no browser-test tooling and adding it was out of scope. Rapid-click, undo ordering, 390 px layouts of Team and Done, and keyboard use of the date picker are listed as not yet covered.

## Prompt 19: Test everything, including edge cases and boundary values (2026-12-17)
- Prompt: "did you also tested edge cases? boundary value?" then "test everything"
- What the AI generated: `src/logic/__tests__/boundary.test.ts` (24 tests: tier cut-offs, time wording, snooze expiry, the 24-hour team window, date filter and search edges), browser runs for rapid clicks, layouts at four widths in both themes, and the date picker, and an updated `docs/EXPLORATORY_TESTS.md`.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: (1) "1 minutes" wording, fixed. (2) Fast repeated clicks on Mark done added several undo steps, so one Undo seemed to do nothing; repeat changes are now ignored in the store. (3) Searching only filler words returned nothing; it now lists everything.
- Trade-off or decision: the undo history limit (30) is not reachable from the screen, so I left it untested. 77 tests now pass.

## Prompt 20: Summary toggle placement and a dashboard chart (2026-12-17)
- Prompt: "also show more/less should be on top right after AI summary", "just say 'Show more' not show more 4 lines", "can we have a graph of summary at the dashboard page"
- What the AI generated: moved the toggle into the summary header next to Regenerate and shortened it to "Show more / Show less"; added an "At a glance" card under the tiles (`glance()` in `src/logic/dashboard.ts`, `Glance` in `Dashboard.tsx`, 2 tests) with a stacked priority bar and per-source bars.
- What I changed by hand and why: <fill in>
- Trade-off or decision: drawn with plain CSS bars, no chart library. Only the priority bar uses colour (colour means priority only); source bars are one neutral colour. Every bar has a text label and a count, so colour is never the only signal. Placed below the tiles so the tiles stay near the top, as asked earlier. Counts cover open items that are not snoozed.

## Prompt 21: Five dashboard charts (2026-12-17)
- Prompt: "create these below": a donut for work by priority, a bar chart for who is blocked (click opens the filtered list), a 7-day sparkline for what happened with today highlighted, a progress ring for done today, and a heat strip for ageing.
- What the AI generated: `glance()` rebuilt in `src/logic/dashboard.ts` (priority, blocked per person, 7-day done counts, done today vs total, ageing buckets), five chart cards in `src/pages/Dashboard.tsx` drawn with plain SVG and CSS (no chart library), and 5 tests. This replaces the earlier priority bar and source bars.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: the "Today" label on the sparkline was cut off at the edge; the line now has side padding.
- Trade-off or decision: colour still means priority only. The donut uses the priority colours; the blocked bars use the Blocked colour; the ring uses the success colour; ageing uses grey steps so "stale" is not shown as an alarm colour. Every chart has a text label and a count, and an accessible description. Clicking a blocked bar opens Search with "blocked <name>", because the feed has no per-person filter. "Done today" is done today out of done today plus everything still open. The mock data has only 7 done items, so the sparkline is flat before Wednesday.

## Prompt 22: Chart colours and clickable charts (2026-12-17)
- Prompt: "improve the color coding in these graphs; also i am unable to click on these donuts or graphs to move to the particular items"
- What the AI generated: stronger chart colour tokens for both themes (`--c-urgent`, `--c-today`, `--c-fyi`, `--c-blocked`, `--c-ok`, `--c-point`, and a three-step amber ramp for ageing); every chart is now a link. Donut slices and legend rows open the feed on that tab; blocked bars open the feed filtered to that person's blocked items (`?blocked=`); sparkline points open the Done list from that day; the ring opens Done or the feed; ageing segments open the feed with a new "Last update" filter (`?age=`). The feed shows that filter and a removable "Blocked: name" chip. One boundary test for the ageing buckets.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: (1) blocked bars first opened Search, which also matches people who only reported or commented on an item, so the bar said 1 and the list showed 2; they now open the feed, which counts items the person owns. (2) The sparkline's top count was clipped. I checked in the browser that all 23 clickable parts open a list with the same count the chart shows.
- Trade-off or decision: colour still means priority only. The pastel priority colours were too faint on dark, so charts now use stronger tokens. Ageing uses one amber ramp (darker or brighter as it gets staler) rather than red, because stale is not the same as urgent. The Done list filter is "from this date", so clicking Wednesday shows Wednesday and later.

## Prompt 23: Chart palette (2026-12-17)
- Prompt: a colour spec for the five charts (strong red, amber and slate for priority with a 2px gap; calm blue for blocked, red only for Urgent; soft blue sparkline with gradient and a bright Today dot; green ring on a darker track; slate, amber, red for ageing with a taller rounded bar).
- What the AI generated: the dark-theme hex values exactly as given, plus matching light-theme values; an `urgent` flag per blocked person in `glance()` and a test; a gradient under the sparkline; a darker ring track; a taller, rounded ageing bar with a minimum segment width so the single stale item shows.
- What I changed by hand and why: <fill in>
- Trade-off or decision: the donut now uses amber for Today, but the rest of the app (badges, tabs, tiles) still uses blue for Today, so the same word has two colours. I followed the spec and flagged it; changing the badges would be a larger change. In light mode I used darker versions of the same hues to keep contrast.

## Prompt 24: Improve dashboard chart colours (2026-12-17)
- Prompt: "Update the colours of the 'At a glance' charts ... Keep the layout, data and behaviour as they are ... Define the colours in one place ... Commit as 'Improve dashboard chart colours'. In docs/AI_LOG.md add this prompt and what I changed by hand." (palette: Urgent #F0534F, Today #F5A623, FYI #5B6478, Blocked #E5677F, accent #7C93FF, Done #34C98B on track #2A3140, ageing #3B4A66 / #F5A623 / #F0534F).
- What the AI generated: all chart colours are CSS variables in `src/index.css` (`--c-urgent`, `--c-today`, `--c-fyi`, `--c-blocked`, `--c-point`, `--c-ok`, `--c-track`, `--c-dim`, `--c-label`, `--age-1..3`) with dark values as given and darker light-theme values; no hex codes remain in `Dashboard.tsx`. Every blocked bar is now the same Blocked colour, which replaces Prompt 23's red-when-urgent rule; the unused `urgent` flag and its test were removed. The ageing bar is 16px tall with rounded ends and a thin outline. The inactive sparkline labels use a slate label colour.
- What I changed by hand and why: you gave the exact palette and the instruction to commit with a given message. <fill in anything you adjusted afterwards>
- Contrast check (computed, dark): label text #8A93A6 on the card is 5.7:1; Urgent 5.1, Today 8.7, Blocked 5.5, accent 6.3 and green 8.3 against the card are all above 3:1 for graphics. Two values you chose are below 3:1 on the card: FYI slate #5B6478 (2.96, just under) and the ageing slate #3B4A66 (1.97). Neither is the only signal: every slice and segment has a text label and a count, and the ageing bar has an outline so its slate segment keeps its shape. Light mode: darker variants are all above 3:1 against white except Today amber (3.5, passes) and the ageing slate (3.5).
- Trade-off or decision: kept your colours exactly rather than adjusting the two low-contrast slates, because the labels carry the meaning. The donut's amber Today still differs from the blue Today used elsewhere in the app.

## Prompt 25: Waiting on you chart (2026-12-17)
- Prompt: "add the Waiting on you chart" (after the AI suggested it for the empty slot, and moved "At a glance" under the summary).
- What the AI generated: `waiting` list in `glance()` (open items that wait on you, longest wait first, since the blocked time or last update), a "Waiting on you" card with one bar per item (top 5), each a link to the item, and a test. Also moved "At a glance" above the tiles at your request.
- What I changed by hand and why: <fill in>
- Trade-off or decision: bars use the accent blue, not a priority colour, because waiting time is not a priority level. Speaker prefixes such as "Farhan:" are stripped from titles since the name is already shown. The wait time uses the blocked-since time when there is one, otherwise the last update, so it is an estimate for Slack threads.

## Prompt 26: Unit and exploratory tests for everything, including the charts (2026-12-17)
- Prompt: "ok, now do unit test and exploratory tests with all the features including graphs"
- What the AI generated: ran type check, 84 unit tests and the build; ran browser sessions for the charts, the new feed filters, live updates after actions, the Demo flows (GitHub failure, tile failure, clear the feed, reset), layout at six widths in both themes and keyboard focus; added the results to `docs/EXPLORATORY_TESTS.md`.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: the three ageing bar segments were clickable at only 16 px tall; links now overlay the bar at 44 px.
- Trade-off or decision: the feed filter pages (`?age=`, `?blocked=`) are checked in the browser, not by unit tests, because that logic lives inside the page. A single stale item gives a narrow segment; its legend row is the larger target.

## Prompt 27: Concise AI summary (2026-12-17)
- Prompt: "make the AI summary concise; remove 'AI generated. Check sources before acting.'; every line links to its source" (the last two are the texts to remove).
- What the AI generated: shorter summary lines in `src/logic/summary.ts` (for example "Rohan blocked 2 days: needs read access to refunds-db from Infra."), the footer line and the "every line links to its source" text removed from the dashboard card, and the optional LLM prompt in `api/llm.ts` now asks for sentences of at most 15 words.
- What I changed by hand and why: <fill in>
- Trade-off or decision: the sources are still shown as chips after every line and the "AI summary" badge stays, so the trust rule (every line cites a source) still holds even though the sentence about it is gone. The "Check sources before acting" note on each item's AI context is unchanged, because you named only the dashboard card. Not tested against a real model: the 15-word limit in the LLM prompt.

## Prompt 28: Summary header layout (2026-12-17)
- Prompt: "keep this 'From 22 items' after 'Your team in the last 24 hours' in the same line" then "keep show more on the left of regenerate"
- What the AI generated: "From 22 items" moved into the title line, and the Show more / Show less toggle placed left of Regenerate, both buttons grouped at the right edge so Regenerate stays put while the summary loads.
- What I changed by hand and why: <fill in>
- Trade-off or decision: "From 22 items" sits between the title and the AI badge, as asked. The card is about 25 px shorter, so the charts start higher.
