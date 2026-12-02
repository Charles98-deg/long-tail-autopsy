# Trending Autopsy: design from real data and real traders

Dec 2, 2026 · @Shar-le

**Where this stands:** five of the nine items are ready now: the one-question spec, the field-notes script, the label test, the usability test plan and the performance budget. Two wait for the collector's first real snapshots: the content inventory and the wireframes. DESIGN.md, the build prompt and the PRD update come after those, as the brief requires.

**Approved:** Shar-le approved the pass bars in the usability section and the targets in the budget section, as written, on 2 Dec 2026 at 17:33 UTC, before any test. They don't change after the first test. A needed change goes in as a dated note saying why.

## One-question spec

The pool page carries the 10-second question, so it is designed first. Every other screen answers one narrower question. "First thing seen" means visible without scrolling on a 375 by 667 pixel screen.

| Surface | The one question it answers | First thing seen | Kept off this screen |
| --- | --- | --- | --- |
| Pool page | What happened to this pool after it trended, and to pools like it? | Status in words, one plain sentence ("Liquidity fell 91% between entry and the 24h check"), then the 72-hour strip with values | The study's method detail; any advice |
| Link preview | Is this pool still alive? | Pool name and status in the title; entry and latest liquidity in the description | Images, until text previews work |
| Live board | Which pools are trending now, and how have they done since they got there? | Freshness ("Updated 3 min ago"), then rows: name, age, liquidity change since entry, strip so far | The finding |
| Ledger | What happened to every pool that trended? | Counts by status, then newest entries first | Pools still under 72h are labelled, not mixed in silently |
| Finding | Do trending pools collapse more often than similar pools that didn't? | One sentence with both rates, the difference, its interval, the number of pools and a PROVISIONAL label | Confirmation-cohort outcomes before 14 Dec |
| Footer | Where does this come from, and can I check it? | "Powered by Coingecko", last update time, method link | Marketing copy |

"Pools like it" on the pool page means the base rate among earlier trending pools in the same age and liquidity bins, from the discovery cohort only, and labelled provisional. If fewer than 10 such pools exist (a proposed cut-off), show the count and no rate.

## Content inventory

**Waiting for the first real snapshots.** None exist yet, and I can't and shouldn't read them from here. Claude Code produces the inventory on your machine from the private store. The report stays local in a gitignored file and never goes to Gemini or the public repo.

**What Claude Code measures** (prompt below):

| Field | Measure | Why the design needs it |
| --- | --- | --- |
| Pool name and token symbol | Character count: shortest, median, longest; any emoji or non-Latin characters | Row width at 375px; truncation rule; font fallback |
| Liquidity at t0 and at each poll | Smallest, median, largest; count of $0 and of missing | Number format from under $1 to millions; what a missing value says |
| Price | Smallest value and how many leading zeros | Whether tiny prices need a compact notation such as 0.0₇123 |
| Pool age at entry | Shortest and longest | Age format (minutes, hours, days) |
| Missing fields | Count per field | Which empty states need wording |
| Status mix | Count per status once polls exist | Whether the ledger leads with counts or with the list |
| Worst rows | 5 rows: longest name, a missing value, $0 liquidity, a migrated pool, the tiniest price. Values only, kept local | The rows every wireframe is drawn with |

**Rules the design commits to now:** long names truncate with the full name one tap away. Missing values show a dash plus the reason. Every number carries its unit. No row is hidden because it looks bad.

```
Read CLAUDE.md first. Task: a content inventory of the private snapshot store, for design only.
- Read the stored snapshots. Make no API calls.
- Write reports/content_inventory.md (add reports/ to .gitignore first): for pool name and token
  symbol, character counts (min, median, max) and any emoji or non-Latin names; for liquidity at
  t0 and at each poll, min, median, max, and counts of $0 and missing; smallest price and its
  leading zeros; pool age at entry (min, max); missing count per field; status counts if polls exist.
- Add 5 worst-case rows (longest name, missing value, $0 liquidity, migrated, tiniest price):
  values only, no raw JSON.
- Never print or log the key. Do not send this file to Gemini. Do not commit it.
- If no real snapshots exist, say so and stop.
```

## Field-notes script

Watch 3 traders do what they already do on their own phones. Don't mention Trending Autopsy until the end. You're looking for what they tap first, what they ignore and the words they use. Those words feed the label test.

**Who:** recruit through Superteam Nigeria, X and Telegram groups. Each has traded a Solana memecoin in the last two weeks and uses GeckoTerminal or DexScreener. Aim for one frequent trader, one occasional trader and one who was rugged recently.

**Setup (2 minutes):** in person, or a video call with mobile screen sharing. Ask permission to take notes and screenshots. Ask them to keep wallet apps closed and hide balances. Record the phone model, how they're connected (mobile data or Wi-Fi) and whether they watch their data use. Label them T1 to T3, with no names in the notes.

**Tasks (15 minutes). Ask, then watch and stay quiet:**

1. "Show me the last token you looked at before buying. Walk me through how you checked it." Note the app, screens and order of taps, and what they skip.
2. "How did you know it was getting attention?" Note whether they mention trending lists, and which ones.
3. "Show me how you'd check whether its pool still has money in it." Note the words they use for liquidity.
4. "Think of the last time something you held went to zero. How did you find out, and what did you look at?" Note their words for it, for example "rugged", "dead", "LP pulled".
5. "Share a token the way you normally would, into your Saved Messages." Screenshot the result. Note what they pasted: a link, a contract address, a screenshot or a chart, and which site the link was from.
6. "Which groups or bots do you use for this?" Note the names only.

**Close (3 minutes):** only now show public v0 if it's live, and ask one question: "What would you expect to see here?"

**Notes template, one per trader:**

| Task | What they did | Where they hesitated | Their exact words |
| --- | --- | --- | --- |
| 1 |  |  |  |
| 2 |  |  |  |
| 3 |  |  |  |
| 4 |  |  |  |
| 5 |  |  |  |
| 6 |  |  |  |

End each set of notes with the three things that surprised you. Keep them in reports/field-notes/, which is gitignored.

## Wireframes

**Waiting for real values.** The wireframes are drawn with the worst-case rows from the inventory, not with made-up numbers. The skeleton below fixes only the order on a 375px screen. Field names are in brackets; there are no values.

```text
POOL PAGE (375px, first screen)
[search: paste pool or token address]
[TOKEN / QUOTE]  [DEX]            [Solscan ->]
[STATUS LABEL]   e.g. one of the six statuses
[ONE PLAIN SENTENCE from fixed rules]
[72-HOUR STRIP: 1h  6h  24h  48h  72h, value under each]
Entered trending [t0, UTC]  ·  age at entry [age]
--- below the fold ---
Pools like this one: [count] trended, [count] collapsed (provisional)
[What the statuses mean]  [Method]  [Powered by Coingecko]

LINK PREVIEW (text first)
Title:       [TOKEN/QUOTE] · [STATUS LABEL] after trending
Description: Liquidity [at entry] -> [latest]. Facts, not advice.
```

**Drawing order:** pool page in all six statuses, then the link preview, then a board card, then the ledger, then the finding. Each wireframe is checked against the one-question spec before the next one starts.

## Label test

Correction, 2 Dec 2026: Claude Code checked this table against METHODOLOGY v0.4 and found six mismatches: alive, migrated, unknown, pools outside the primary cohort, which status wins when two apply, and the pool-page sentence. The rule column below is withdrawn until it is re-derived from v0.4. Under v0.4's outcome blackout, every pool shows "tracking" until v0.5 is pushed. So labels are first needed for v0.5 (Sat 5 Dec), and the label and usability tests start after that. The winning words are fixed before the final screenshots on 12 Dec. Each label must match the definition in METHODOLOGY v0.4, so Claude Code checks the rule column against it before the test. None of the labels says "rug": that word implies intent, and the study records only what happened.

| Status | Rule (check against METHODOLOGY v0.4) | Option A | Option B | Must not be read as |
| --- | --- | --- | --- | --- |
| Alive | No collapse by the 72h check | Liquidity held | Still has liquidity at 72h | Safe to buy |
| Collapsed | Pool and token liquidity both at or below 20% of entry at the same check | Liquidity collapsed | Lost 80% or more of liquidity | Proven scam |
| Migrated | Liquidity moved to another pool | Moved to another pool | Migrated | Collapsed |
| Unknown | The API stopped returning the pool before 72h | No data after \[time\] | Data stopped | Collapsed |
| Too early | Less than 72h since entry | Tracking: \[h\] of 72h | Too early to judge | Alive |
| Pending | Entered 9 to 11 Dec; scored once on 14 Dec | Result on 14 Dec | Pending confirmation scoring | Hidden or changed |

**The interval.** Brackets are filled from real results; none exist yet.

- **Option A:** "Trending: \[X\]%. Similar pools: \[Y\]%. Difference: \[D\] points (95% interval \[L\] to \[U\])."
- **Option B:** "Trending pools collapsed \[D\] points more often than similar pools. The real gap is likely between \[L\] and \[U\] points."
- **When the interval includes zero:** "No clear difference. The gap could be anywhere from \[L\] to \[U\] points."

**Script (10 minutes per trader, 5 traders):**

1. Show each label alone on a card, with no other context. Ask: "What do you think happened to this pool?"
2. Show the same label on the pool page. Ask: "Is this page telling you to buy, sell, or neither?"
3. Show the interval sentence. Ask: "Say this in your own words. Is it a promise?"
4. Show both options for one label. Ask: "Which is clearer, and why?"

Score each answer right, partly right or wrong, and write down their exact words. A label that fails is reworded and retested with two new traders.

## Usability test plan

Test 5 traders once v0.5 is live, between Sat 5 and Tue 8 Dec, then fix what fails before the 12 Dec screenshots. Five is enough to find most problems in a small qualitative test ([Nielsen Norman Group](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/)). Each trader uses their own phone on their usual connection, and at least 2 are on Android.

**Method:** think aloud. You stay silent apart from reading the task. Time each task with a stopwatch. Score each one unaided, helped or failed, and write down every misreading word for word. Screen-record only with permission, and with wallets closed.

**Before the tasks, a 5-second test:** show a pool page for 5 seconds, hide it, and ask "What was that page about?"

| Task | What you say | Success means | Time measured |
| --- | --- | --- | --- |
| 1. Find a pool | Send them a real pool address from the ledger on Telegram. "Find what happened to this pool." Start on the home page | They reach the right pool page without help | From first tap to the pool page |
| 2. Read it | "What happened to this pool after it trended? And to pools like it?" | Right status, and "pools like it" read as a count from earlier pools | From page load to their answer |
| 3. Share it | "Send this to your Saved Messages the way you'd send it to a friend." | Link sent, and the preview shows the name and status | Not timed |

### Proposed pass bars (approve before any test runs)

| Measure | Pass | If it fails |
| --- | --- | --- |
| 5-second test | 4 of 5 say it shows what happened to a pool after it trended | Rewrite the page's first line |
| Task 1 | 4 of 5 unaided | Move or reword the search |
| Task 2, correct | 4 of 5 right, and none read it as buy, sell or safe | Reword the label or sentence; retest with 2 new traders |
| Task 2, time | Median 10 seconds or less | Change the order of the first screen |
| Task 3 | 4 of 5 share it, and every preview shows name and status | Fix the preview tags |
| Each status label | 4 of 5 right, and none read it as a safety verdict | Switch to option B or reword |
| Interval sentence | 4 of 5 explain it as a range, and none call it a promise | Switch to option B or reword |

Record the results, anonymised as T1 to T5, in docs/EVIDENCE.md. Keep only the summary there; full notes stay in reports/.

## Performance and accessibility budget

Every page must load and answer its question on a cheap Android over slow mobile data. The external thresholds below are sourced. The page-weight and score targets are my proposals, for you to approve.

| Check | Target | Basis |
| --- | --- | --- |
| Largest Contentful Paint | 2.5 s or less | [web.dev](https://web.dev/articles/vitals) "good" threshold |
| Interaction to Next Paint | 200 ms or less | Same source |
| Cumulative Layout Shift | 0.1 or less | Same source |
| Lighthouse, mobile mode | Performance 90 or more; Accessibility 95 or more | Proposed. Mobile mode simulates Slow 4G (150 ms round trip, 1,638.4 Kbps) and a 4x slower CPU ([Lighthouse docs](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md)) |
| First-load page weight | 300 KB or less compressed, of which JavaScript is 70 KB or less | Proposed. Static pages from JSON; at most one subset web font |
| Text contrast | 4.5:1, or 3:1 for large text | [WCAG 2.2, 1.4.3 (AA)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |
| Status marks and controls | 3:1 against their background | [WCAG 1.4.11 (AA)](https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html) |
| Automated accessibility check | 0 serious or critical issues in axe | Proposed |
| Tap targets | 44 by 44 px | Proposed house rule |

**How each is checked:**

1. Lighthouse in mobile mode on each page type: board, pool, ledger and finding. Save the reports in reports/lighthouse/.
2. axe on the same pages, run from Playwright so it repeats on every build.
3. Chrome DevTools network throttling at its slowest 4G preset: time the pool page from tap to readable status.
4. A real low-end Android on mobile data: the same timing, with a stopwatch. Record the phone model.
5. Link previews: paste a pool link into a real Telegram chat and into an X post draft. Telegram builds previews from the page's Open Graph tags and caches them, so after any fix send the link to @WebpageBot to refresh it ([guide](https://www.heymeta.com/link-preview/telegram), secondary source). Screenshot both.

## What happens after

DESIGN.md and the build prompt wait for two inputs: the inventory and the field notes. The PRD update waits for the tests. Dates are UTC.

1. **Collector live (S, tonight at the earliest):** first real snapshots exist.
2. **Content inventory (S + a few hours):** run the prompt above. Send me only the summary numbers: lengths, ranges and missing counts. No pool names or raw rows.
3. **Field notes (Thu 3 Dec):** observe 3 traders. This watches their current tools, not our product, so it doesn't break the rule that testing waits for v0.
4. **DESIGN.md and the build prompt (Thu 3 Dec):** I write both from 1 to 3. Claude Code draws low-fidelity wireframes locally with the worst-case rows, pool page first.
5. **Public v0 (Fri 4 Dec 20:00):** ships with the option A labels.
6. **Label and usability tests (Sat 5 to Tue 8 Dec):** against the pass bars you approved.
7. **Fixes, then screenshots (by Sat 12 Dec).**
8. **PRD update:** what traders actually did, which bars passed, and what changed as a result.

## Sources

Opened 2 Dec 2026:

- [web.dev: Web Vitals](https://web.dev/articles/vitals)
- [Lighthouse: throttling](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md)
- [WCAG 2.2: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [Non-text Contrast](https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html)
- [Nielsen Norman Group: test with 5 users](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/)
- [HeyMeta: Telegram link previews](https://www.heymeta.com/link-preview/telegram) (secondary)
- Status rules: the repo's METHODOLOGY.md and PRODUCT.md. Check them against v0.4 before the label test.
