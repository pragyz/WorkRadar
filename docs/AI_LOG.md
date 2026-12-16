# AI workflow log

Tool: Claude Code (Claude Sonnet 5.5) in VS Code
Spec given to the AI: BUILD_PROMPT.md (written with Claude from the PRD and UX designs)

## Steps 1 to 10, built in one pass (2026-12-16)
- Prompt: the full Part A specification pasted at once (the "one-shot" route), then the Step 1 prompt from Part B.
- What the AI generated: the whole MVP. App shell (sidebar, theme toggle, routes, NotFound, vercel.json, public/_redirects), mock data, ranking, summary, search parser, store with Undo and persistence, Dashboard, Feed, Item detail, Search, Snoozed, Demo panel, vitest tests (15), README.
- What I changed by hand and why: <fill in>
- Bugs found and how they were fixed: Node was not installed and Homebrew compiled from source, so a prebuilt Node was used instead. A vitest config type clash (two copies of Vite) was fixed by moving test config to `vitest.config.ts`. One parser test assumed the wrong filter order.
- Trade-off or decision: ranking, summary and question parsing are rule-based, not an LLM, so the demo is reliable and every summary line is cited. The optional LLM hook is present but off. Extra optional item fields (`whyHint`, `gist`, `waitingOn`) were added so the "why ranked" and summary text match the spec.
- Note: the staged route (Part B) is recommended for the assignment; this entry records that the one-shot route was tried first. Add your own prompts and manual edits per step from here.
