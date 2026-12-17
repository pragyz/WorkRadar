# Exploratory tests

Manual, session-based tests of every page, run in a real browser against the dev server (2026-12-17). Each charter says what was tried and what happened. Mock data was reset first (Demo > Reset demo data).

| Page | Charter | Result |
|---|---|---|
| All routes | Open `/`, `/feed`, `/team`, `/done`, `/search`, `/snoozed`, `/nope`, `/items/zzz`. Check page title, active nav item, stray text. | Pass |
| All 30 item pages | Each has an h1, AI context of 80+ characters, a timeline, no `undefined`, `NaN`, `[object]`, raw `{slaTime}` or `[it-xx]` text, no self-links or dead links. | Pass |
| Not found pages | `/nope` and `/items/zzz` should have a heading. | **Bug found, fixed**: no `<h1>` (heading was an `h2`). `EmptyState` now takes a `page` prop. |
| Search | Inputs `(`, `[`, `\`, `a+b`, `.*`, `$^`, `#`, `?`, 600 characters, Japanese, a space, `<img onerror>` and `<script>` strings. | Pass: no crash, no script ran, no injected nodes, "No results" shown. |
| Search | `ROHAN`, `rohan's work`, `PAY-`, `4.12`, repeated words, contradictory filters ("blocked and done"). | Pass. "blocked and done" shows both chips and zero results (plausible). |
| Search | Single filler words `what` / `who`. | Note: zero results. Acceptable, not changed. |
| Feed | `?tab=bogus`, `?source=bogus`, duplicate `tab` params. | Pass: falls back to All or uses the first value. |
| Team | `?show=bogus`. | Pass: falls back to All. |
| Done | `?from=garbage`, `?from=` (empty), a future date, a date before the data, `2026-02-30`. | Pass: garbage and empty mean all time, future date shows the "Nothing finished in this range" state, `02-30` rolls over to 2 March. |
| Saved state | Corrupt `wr-state-v1`: invalid JSON, `{"overrides":null}`, an array, unknown ids, null and string entries, `42`, `null`. | **Bug found, fixed**: `null` overrides passed the type check. `load()` now rejects null and arrays. All cases now render the feed; unknown ids are ignored. |

## Second round: boundary values and the earlier gaps (2026-12-17)

| Area | What was tried | Result |
|---|---|---|
| Tier edges (unit tests, `boundary.test.ts`) | SLA at exactly 24h and 24h + 1 ms; P1 idle exactly 48h and 1 ms less; due at the last millisecond of today and 1 ms after; SLA score bonus at exactly 6h; blocked-score cap (48) and zero or negative time | Pass |
| Time wording | 0, 1, 2, 59, 60 minutes; 47h, 48h; a future time | **Bug found, fixed**: "1 minutes" (now "1 minute") |
| Snooze expiry | Snoozed until exactly now, 1 ms later, 1 ms earlier | Pass |
| Team 24-hour window | Finished exactly 24h ago, 24h + 1 ms, just now; 9 reportees | Pass |
| Done date filter | Finished at the exact start of the chosen day and 1 ms before; leap day; malformed and impossible dates | Pass |
| Search | Empty, whitespace, one character, filler-only, repeated words, regex characters | Pass |
| Rapid clicks | Three fast clicks on Mark done, then one Undo | **Bug found, fixed**: each click added an undo step. A repeat of the same change is now ignored, so one Undo restores the item. |
| Layout | Dashboard, Feed, Team, Done, Search, Snoozed and item detail at 320, 390, 768 and 1440 px, dark and light | Pass: no horizontal scroll or off-screen content. The only small targets are an inline link in the headline sentence and the date input, which sits in a 44 px label. |
| Date picker and presets | Today, Last 7 days, All time, cleared, 1900, a date past the maximum | Pass: past-maximum shows the empty state |

Not done: the 30-step undo limit cannot be reached from the UI (only the latest action has an Undo button), so it is not tested. Screen-reader testing was not done.

## Third round: dashboard charts and the new filters (2026-12-17)

| Area | What was tried | Result |
|---|---|---|
| Chart cards | All 6 render (priority, blocked, what happened, done today, ageing, waiting on you); numbers match the tiles (20 open; ageing 13 / 6 / 1; 9%); no `undefined`, `NaN` or `Infinity` | Pass |
| Chart links | All 29 links have a name and an internal address; every one of the 20 distinct destinations renders a page | Pass |
| Chart accessibility | Every SVG chart has a label; HTML and SVG links can take keyboard focus; a focus style exists | Pass |
| Feed filters from charts | `?age=fresh` 13, `mid` 6, `stale` 1; `?blocked=rohan` 1; unknown person or age value is ignored (all 20); combined filters (`blocked` + `age`, `age` + `tab`, `age` + `source`) give sensible counts | Pass |
| Live updates | Mark done: open 20 to 19, done 2 to 3, urgent 2 to 1, Rohan leaves the blocked chart. Reopen: back to 20 / 2. Snooze: open 19 and the item leaves Waiting on you | Pass |
| Demo: GitHub failure | Charts still render, open count drops to 17 | Pass |
| Demo: Who is blocked tile failure | All 6 charts still render | Pass |
| Demo: clear the feed | Donut 0 open, blocked and waiting show their empty messages, ring 100%, ageing zeros, no `NaN` in any SVG attribute, feed and the age filter show "caught up", Done lists 27 (the 3 snoozed items stay snoozed) | Pass |
| Demo: reset | Back to 20 open | Pass |
| Layout | Dashboard at 320, 390, 768, 1100, 1280 and 1440 px in both themes: no horizontal scroll, 1, 2 or 3 columns as expected | Pass |
| Tap targets | **Bug found, fixed**: the three ageing segments were links only 16 px tall. Links now sit over the bar at 44 px tall; the bar looks the same. | Fixed |

Test expectations that were wrong, not the app: the Done list shows 27 (not 30) after "clear the feed", because snoozed items are not cleared; and "mark all done" lives in the Demo menu, not on the feed.

Known small things: the "Over 3 days" segment is only 19 px wide when there is a single item (its legend row below is the larger target).

## Not covered
- Screen-reader testing.
- Very long names or titles (the mock data has none).

## Re-running
`npm test` covers the logic. The browser charters above are manual; repeat them after any change to routing, search or storage.
