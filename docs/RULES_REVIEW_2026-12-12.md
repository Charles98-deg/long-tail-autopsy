# Trending Autopsy: rules review and rolling-answers proposal (12 Dec 2026)

Status: **review of 12 Dec 2026. The owner approved the proposal the same day; the rules in force are in `docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md`, which differs from this proposal: windows 1 and 2 are not pooled, and a firm answer follows a power calculation and three fixed checks.**

Read for this review: every `.md` file on `main` (b418c9f), including `docs/METHODOLOGY.md` v0.4, `docs/METHODOLOGY_AMENDMENT_2026-12-07.md` (items 1 to 32), `docs/DECISIONS.md` (1 to 30), `docs/AUTOPSY_RULES.md`, `docs/PRODUCT.md`, `PRODUCT.md`, `README.md`, `docs/CONTRACT.md`, `docs/PLAN.md`, `docs/PRD.md`, `docs/VALIDATION_CRITERIA.md`, `docs/WEBSITE_BRIEF.md`, `CLAUDE.md`; plus `docs/WINDOW_2.md` on the `second-window` branch, the collector's entry window (`schedule.ts`), the scoring guard (`scripts/score.py`, `.github/workflows/score.yml`), the public views (`supabase/migrations/`) and the progress text (`site/model.js`). Counts quoted are from the public board, 12 Dec about 07:45 UTC: 29 trending coins in the main group, 27 with comparison coins, 78 comparison coins.

---

## 1. Your question, answered plainly

**What happens on 15 Dec under today's rules?**
1. 01:00 UTC: the collector stops taking readings (it already stopped taking new coins on 11 Dec 23:59 UTC).
2. 01:15 to 06:00 UTC: the scoring script runs once and writes one result row.
3. That row is labelled an early read with no claim either way, because 27 is far below 100.
4. After that, nothing updates. Coin pages still show raw dollars only. Comparison coins stay hidden. The key ends 31 Dec.

**So what next?** Under today's rules, nothing. That is the real problem, and you were right to push on it.

**How long does a product like this take to give an answer?** There are three different answers, and the site should show all three:

| Question a visitor has | When it can be answered | Why |
|---|---|---|
| "What usually happens to coins like this one after they trend?" | **Right away**, from coins that already finished | This is the base rate. It is what a trader needs at the moment a coin trends. Today it is hidden until 15 Dec. |
| "What happened to this exact coin?" | Partly at 1h, 6h, 24h and 48h; **final at 72 hours** (plus up to 1 hour if a check has to be retried) | The question is about 72 hours, so the final answer can't come sooner. |
| "Do trending coins lose their money more often than similar coins that didn't trend? Yes or no?" | Once **100 matched coins have finished**. At about 8 to 11 a day, roughly 10 to 12 days of collecting plus 3 days of waiting (rough, based on the first window) | Fewer than 100 gives a number with a wide range, which is an early read, not a yes or no. |

---

## 2. The three biggest problems

1. **It was built as a one-off exam, not a product.** One entry window of about 3.2 days, one count on one date, then the collector stops. Even the window-2 draft repeats the pattern (one more count, on 31 Dec) and throws away every coin that trends from 12 to 15 Dec. New coins trend every day; the product stops answering after one day.
2. **The 100-coin bar could never be met in this window.** At the pace we saw (27 matched coins in about 3.2 days), window 1 needed roughly 12 days to reach 100. The late start (amendment of 7 Dec) shortened the window but did not face that fact. Keeping the 100 bar is right; running a window that could not reach it guaranteed an early read.
3. **Nobody gets a per-coin answer, before or after 15 Dec.** The sealing rule hides every coin's outcome until the count. And after the count there is still no public view for per-coin results or comparison coins: `docs/CONTRACT.md` says it "needs a second migration", which was never built. The autopsy panel has rules (`docs/AUTOPSY_RULES.md`) and site code, but no data job, no database view and no runbook (`docs/AUTOPSY_RUNBOOK.md` is referenced but does not exist). So on 15 Dec a visitor gets one "early read" number and coin pages that look exactly as they do today.

---

## 3. Full critique

### What works, and why it matters

- **Rules written before data, and provably so.** Tag `analysis-freeze` (8 Dec) and `autopsy-rules`, a dated amendment, a claim rule that refuses to overclaim. This is the strongest thing in the project. Most "trending coins rug" posts are hot takes; this is a checkable method, which fits the judges' lens ("is the insight original and accurate").
- **Fair comparison.** Each trending coin gets up to three lookalikes picked at the same moment, on the same exchange, of the same age and size, that never trended. That is what turns a scary number into an answer.
- **Honest about gaps.** A missing reading is never counted as a collapse; the "Unknown" share is reported and the headline is flagged if it passes 15%. Limits are stated: not cause and effect, dollar value mixes price falls with money being pulled.
- **Careful words.** No "rug", "scam" or "safe". Statuses are marked as ours, not CoinGecko's. Attribution is in place.
- **Solid plumbing.** Raw responses stored unchanged and private, a call guard, a 60-minute retry rule, tests.
- **The gap is real.** The closest public thing found in competitor research (Alphalumina) shows post-trending stats without a matched comparison.

### What doesn't work, and why

1. **One count, one date** (amendment items 2 and 4). Fine for a lab study, wrong for a product. A visitor in January learns nothing new.
2. **100-set bar versus a 3-day window** (item 5). See problem 2. The bar comes from the power check in `METHODOLOGY.md` section 7 (110 sets gives about 78% chance to detect a 15-point gap). It should stay; the window had to grow.
3. **Seal on per-coin facts** (item 6). The seal protects the overall comparison from being bent. It doesn't need to hide a finished coin's own outcome, because that coin's rules were fixed before it trended. Also, the seal is partly theatre: each trending coin's raw dollars are already public, so anyone can work out its fall. The real protection is the frozen, tagged rules, not the hiding.
4. **The answer comes after the trader's decision.** A trader looks at a coin the moment it trends. What helps then is the base rate from earlier coins. The current design withholds exactly that.
5. **Nothing for after 15 Dec.** No public per-coin results, no comparison coins, no autopsy data job. Window 2 is a draft, not approved, and starts 16 Dec, so 12 to 15 Dec coins are lost (comparison coins must be picked the moment a coin trends; that can't be redone later).
6. **Single point of failure on submission day.** The count may only run 15 Dec 01:15 to 06:00 UTC, with no override, and needs the repository secret `SCORING_DB_URL` (I could not check from here whether it has been added). If it fails, the result is "pending" on the day you submit.
7. **Too many rule files, many out of date.** About 35 `.md` files. The method is v0.4 plus an amendment that edits it by line number. `docs/PRODUCT.md`, `docs/PLAN.md`, `docs/PRD.md` and `CLAUDE.md` still describe old plans (discovery and confirmation cohorts, the 3 Dec gate, "Result after 14 Dec", a Python collector, an undecided stack). A judge can't tell which rule is in force without reading four files side by side.
8. **Promises not kept.** The Solana chain cross-check (CLAUDE.md rule 7, PLAN section 5) is not built. The README says so honestly, but other docs still list it as part of the product.
9. **The outcome measures dollars, not intent.** "Lost 80% of its money" counts a price crash and money being pulled the same way. The method says so (section 10). The site must keep saying "lost most of its money in dollars", never "was rugged".
10. **Not cause and effect.** CoinGecko's trending list includes a safety screen, and lookalikes are matched only on exchange, age and size. Stated in the method; it must stay stated on the answer page.

---

## 4. Proposed new rules: "Rolling rules v1"

Same question, same outcome definitions, same thresholds, same lookalike picking, same 100-set bar. What changes is **when** answers come out and **how long** the product keeps running.

**R1. Coin card at 72 hours.** Every trending coin gets its own result card the moment its 72-hour check is done (or its 60-minute retry ends). The card shows its status in the approved neutral words (lost 80% or more of its money coin-wide; pool emptied but the coin's money held elsewhere; no 80% drop seen; not enough data), plus its comparison coins with their names, readings and statuses. Before 72 hours the card shows "so far" facts at each check, with the time left until its final result.

**R2. Running scoreboard, updated once a day.** At 01:15 UTC every day, the same frozen scoring code runs over every matched set that has finished, and the site shows: share of trending coins that lost 80% or more within 3 days, the same share for their lookalikes, the gap with its range, how many sets it is based on, and the "not enough data" share.

**R3. Honest confidence label, fixed now.**
- Under 30 finished sets: "Too early. Shown, not a finding."
- 30 to 99: "Early read. No claim either way."
- A firm yes or no is checked only at 100, 200 and 400 sets, and only with a stricter 99% range that must exclude zero. Reason: looking every day at a 95% range would raise false alarms. If a later check reverses an earlier claim, the page says so with the date.

**R4. Rules are fixed per window.** Each window has a rules version, committed and tagged before it opens. Any rule change takes effect only in the next window, never in the middle of one.

**R5. Window 2 opens right after window 1 stops.** Entries from 15 Dec 01:15 UTC to 27 Dec 23:59:59 UTC; checks until 31 Dec 01:10 UTC, before the key ends (the timing already drafted in `docs/WINDOW_2.md`, moved one day earlier). Later windows run month by month, only if there is a key that includes the lookalike search (megafilter): a prize plan applied by 15 Jan 2027, or a paid Analyst plan.

**R6. One pooled scoreboard, declared now.** Windows that share the same outcome rules are pooled on the scoreboard. Windows 1 and 2 qualify. Each window is also reported on its own. This pooling must be declared **before** window 1 is counted; deciding it after seeing window 1's result would look like shopping for an answer.

**R7. Window 1 keeps its own rules.** Counted once on 15 Dec as written. Its coin cards and comparison coins are published right after its count (R1).

### What a visitor sees on the first screen

1. One line with the running answer: "Of N trending coins we've finished, X% lost most of their money within 3 days. Of similar coins that didn't trend: Y%." plus the confidence label and "firm answer at 100 coins (now N)".
2. "Trending now": each coin with its clock ("final result in 41 h").
3. "Just finished": the latest coin cards, each with its comparison coins.
4. No countdown to a single date.

### Does this hurt the study's credibility?

- **Changing window 1's rules before its count would hurt.** Lowering the 100 bar, moving the count, or changing any outcome rule now would look like bending the rules to get a result. This proposal does none of that.
- **This proposal only adds** what gets published after the count and the rules for later windows. If it is committed, pushed and tagged before 15 Dec 01:15 UTC, nobody (us included) has seen any result when it is fixed, so it costs no credibility.
- **Safest path:** keep the 15 Dec count exactly as written; publish these rolling rules as a dated amendment now; they apply from 15 Dec 01:15 UTC.

### Coins that trend 12 to 15 Dec

They are lost under both options below, because their lookalikes had to be picked at the moment they trended.
- **Option A (suggested): open window 2 at 15 Dec 01:15 UTC.** The collector change is deployed after window 1's last checks are taken, so window 1 can't be harmed. Costs about 3 days of coins.
- **Option B: open window 2 on 13 Dec.** Saves about 2 days of coins, but changes the live collector while window 1's last checks are still due (they finish 14 Dec). A bug could cost window-1 readings.

---

## 5. What changes for the 15 Dec submission

At submission time the site would show: window 1's early read with its numbers; every window-1 coin card with its comparison coins; window 2 live, with new coins arriving and their clocks running; and the daily scoreboard. The demo story becomes: "rules locked before any data, first read out, and it now updates every day."

Build list, only after a yes (nothing is built yet):
1. Amendment file and tag, pushed before 15 Dec 01:15 UTC (must come first).
2. Database: views that publish per-coin results and comparison coins after each coin's 72 hours (and window 1's after its count).
3. Scoring: a daily run for the pooled scoreboard and window 2. The window-1 one-time script stays untouched.
4. Collector: window 2 opening 15 Dec 01:15 UTC and running to 31 Dec 01:10 UTC (built on the `second-window` branch).
5. Site: first screen, coin cards, scoreboard, confidence label.
6. One short `RULES.md` saying which rules are in force; old plans marked as history.

Still yours before 15 Dec: confirm the `SCORING_DB_URL` repository secret is set.

Nothing here is financial advice. Powered by CoinGecko.
