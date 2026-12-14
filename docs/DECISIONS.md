# Decisions made under full control mode (from 8 Dec 2026 18:59 UTC)

Review these after. Each line: what, then why.

1. **New passwords, set by script** (`scripts/collector_admin.py`), kept in `~/.collector_secret` (0600). Why: three hand-typed attempts failed. The old file there held a password no longer in use, so it was replaced.
2. **The database password is sent as its SCRAM fingerprint, never as text.** Why: SQL text can end up in server logs.
3. **Key check before commits matches the CoinGecko key shape (`CG-...`) instead of comparing with `.env`.** Why: you ruled out reading `.env`.
4. **Supabase and bun are run so they cannot load `.env`** (empty folder, `--no-env-file`). Why: same rule.
5. **Bug found by the first test run:** CoinGecko sends money values with up to 49 decimal places; the collector refused more than 30, so every young pool was dropped. Now up to 100. Method unchanged; noted in the Changelog with S.
6. **Switched on 19:27 UTC; S = 2026-12-08T19:30:01Z.** Why: data cannot be collected later. The 7 pools already trending were created before S, so they are "Outside main group" with no lookalikes (amendment item 19).
7. **The timer stops itself on 15 Dec 01:10 UTC** (item 2: runs continue to 01:00).
8. **New public `status_v`** (pooled health only). Why: the health check needs a heartbeat even when no pool is listed.
9. **Switch-on is `supabase/ops/switch_on.sql`, not a migration.** Why: a local database reset must never call the live function.
10. **Hosting is GitHub Pages, not Vercel or Netlify.** Vercel's connection needs you to sign in again. Netlify's new project came with a team login wall and the permission system refused to let me remove it, so I did not. An empty Netlify project `trending-autopsy` exists; delete it if you like.
11. **A refused number now raises a serious alert** (review). Why: bug 5 was silent.
12. **`rotate` now updates the timer's password too, and `call` is refused once the timer is on** (both reviews).
13. **Accepted risk (security review):** Supabase's `pg_net` lets any database account read the queued request, which holds the collector password for a moment. The public key cannot reach it. Not changed during the study.
14. **Gemini review skipped:** out of quota until about 14 Dec. Reviews were ecc:code-reviewer and ecc:security-reviewer only.
15. **Your staged changes to `CLAUDE.md` and `README.md` are left out of my commits** until the README link is added.

## 16. README rewritten, Solana claim made honest (9 Dec 2026)
- **Decision:** replaced the README with one that matches what runs today (Supabase collector, static site on GitHub Pages) and links the architecture doc, status and decisions. Kept the owner's wording for the CoinGecko list and the attribution line.
- **Why:** the staged README described a Next.js `web/` app and local data files that are not the live system. It also said a 50-pool Solana sample "is cross-checked"; that check is not built, and the project rules forbid claiming Solana integration that does not exist. It now says "not built yet".
- **Left alone:** the owner's staged `CLAUDE.md` edit (not mine to commit; it also names untracked files).

## 17. Architecture doc taken from the helper's draft (9 Dec 2026)
- **Decision:** merged `docs/ARCHITECTURE.md` as the helper wrote it, after checking its file-and-line proofs against the code: 52 of 53 references matched, the 53rd was ordinary prose.
- **Why:** the user asked for diagrams built from real code. Rendering on GitHub is checked after the push.

## 18. "0 lookalikes" on the Finding page was expected, then resolved (9 Dec 2026)
- **Question:** the page showed 8 pools followed and 0 lookalikes. Failing, or expected?
- **Finding:** expected at that moment. Every pool then followed was created before S, and the rule (amendment item 19) gives those the reason `created_before_s` and no lookalikes. Since then, 5 events entered the main group; all 5 finished their draw with controls (26 rows across the primary and relaxed lists). At 10:47 UTC the public board served 15 pools: 10 outside with `created_before_s`, and 5 with lookalikes. One of those 5 shows as "Outside main group" because its pool share is below 0.8 (the primary-cohort rule); it still gets lookalikes under the relaxed list. No code change needed.
- **Evidence:** counts from `collector.events` and the public `board_v`; no readings queried.

## 19. Design upgrade, steps 1 to 4 (9 Dec 2026): stopped for the owner's pick
- **Concept:** the red-pencil mark is the seal on the overall result, not a reading. A first draft circled a reading below 80%; dropped because a per-pool outcome label is forbidden before scoring (amendment item 6, line 18).
- **Moodboard:** six 360 px screenshots taken; PNGs are other sites' pages, so they stay local and are git-ignored. Notes are committed.
- **Directions:** generator run three times (3 moods). Its raw output (green with Fira, blue with JetBrains Mono, navy with a serif) was used as input, not copied: web fonts dropped for load speed, palettes re-derived and contrast computed (all text pairs 4.5:1 or better, rules 3:1 or better).
- **Fonts:** at most two families. A and C use a system serif plus a system sans; B uses one system monospace.
- **Previews:** built by three helpers, each in its own folder, from the live public board (15 pools, 10:45 UTC run). No outcome labels, dollars only, lookalikes as a count. Pool page shows ALM / SOL, which has 3 of 6 readings; its raw dollar readings sit side by side, which is the per-pool numbers the owner asked to publish.
- **Known gaps:** contrast of the final pages (not just tokens) is not yet re-measured; the animations were not seen in a live browser; only `site/` will change after the pick.

## 20. Direction A applied to the whole site (9 Dec 2026)
- **Owner's pick:** A, "Manila folder". Applied to Board, pool, Finding and Method through `site/style.css` and the small view changes in `site/app.js`. Only `site/` changed; the contract, data, collector and method were not touched.
- **Shorter top:** the old intro paragraph and big search box moved below the list; the top is now the name with the CoinGecko credit, one LIVE line, the question, the red seal, and a slim "Cases" row with search. At 360 x 800 four cases fit without scrolling (before: about one).
- **LIVE line** (`liveLine` in `model.js`, tested): "● LIVE · N cases open · next check in N min". Not live (stale over 30 min, last run failed, daily-call stop, or no update) it reads "○ NOT LIVE · last update ...", so shape and words both change. After 15 Dec 01:00 UTC it reads "○ CLOSED". "Next check" is the next :00/:15/:30/:45 slot.
- **Seals:** Board and Finding (before the result): "Overall result sealed until 15 Dec 2026, 01:15 UTC". Pool page: "No verdict on a single pool". Static text, no data. The Board seal disappears once a result row exists.
- **Check-in dots:** six per case (entry, 1h, 6h, 24h, 48h, 72h); filled = read, hollow = not yet due, crossed = missed; plus "2 of 6 read" text and an aria label. Dots show that a reading exists, never what it says. The fill-in animation scales the dot, so a read dot is never drawn hollow.
- **Impeccable pass (typeset, colorize, bolder, delight):** serif/sans role scale with balanced headings; teal accent for the live mark, links and current tab (red stays on the seal only); the seal drawn as a double-ruled stamp and dots enlarged; one delight moment, the seal stamping down once on page open (off under reduced motion). Removed from the first draft because the quality floor bans them: a one-sided bar on the case cards, and small labels above headings ("Finding · not out yet", "Method"; the scored date and label now sit under the Finding heading).
- **Kept on purpose:** the ruled-paper texture (detector advisory "stripes"): it is the case-file paper, part of the picked direction.
- **Fonts:** two families only, both system fonts (Georgia, system sans). Pool addresses moved from monospace to the sans font (base58 has no 0/O/I/l, so it stays readable).
- **Security policy:** `img-src` widened from `data:` to `'self' data:` so the favicon and touch icon can load; the pinned test was updated for that reason.
- **Link preview and icons:** `site/og.png` (1200 x 630) is static, so it carries no live number ("Followed live, checked every 15 minutes"). Source in `docs/design/og-source.html`. Favicon is an SVG folder with one filled and one hollow dot, plus a 180 px touch icon.
- **Hosting note:** the live site is GitHub Pages (`pages.yml`), not Vercel. The Vercel connector needed re-authorisation and the Netlify team blocked removal of an empty project, so nothing was deployed there.

## 21. Speed and accessibility measurements (9 Dec 2026)
- **PageSpeed Insights could not be used:** Google's shared free quota for key-less requests was exhausted (HTTP 429 twice). A key would have to be created in a Google account, which was not asked for, so none was made. Local Lighthouse 13.7 (same engine, mobile, simulated slow 4G, headless Chrome) was run against the live GitHub Pages link instead.
- **Before the fix (first live run):** performance 43, layout shift 0.939. **After (median of three, live):** performance 62, accessibility 100, best practices 100, SEO 91, layout shift 0.001, first paint about 1.9 s, largest paint about 2.4 s.
- **Target missed:** performance 90 is not reached. The remaining cost is blocking time (1.7 s to 7 s between runs). The machine running the test has 2 cores and a load average of 4 to 7, so the numbers swing widely and are pessimistic, but I cannot show the page would reach 90 on a quiet machine. Tried without effect on a loaded box: removing text-wrap, animations, the paper texture, wide word-break, and the symbol glyphs in the LIVE line. Kept because they help or cost nothing: reserved space against layout shift, `content-visibility` on off-screen rows, narrower word-break rule, animation only on the first eight rows, module preloads.
- **Next step for the owner:** run https://pagespeed.web.dev/analysis?url=https://charles98-deg.github.io/long-tail-autopsy/ once the daily quota resets, and send the numbers back.
- **Accessibility:** axe-core 4 (WCAG 2.0 to 2.2 AA and best practices) found 0 violations on Board, a pool page, Finding and Method at 360 px; no horizontal scroll; every tap target 44 px or more; smallest text 12 px; one red seal per screen. At desktop width axe flags one Finding link as "target size" because it sits under the sticky tab bar at that scroll position; not seen at 360 px.
- **Colour-blindness:** statuses checked under grayscale and a red-green (deuteranopia) simulation; filled, hollow and crossed dots plus the words LIVE / NOT LIVE and "read / not yet due / missed" all stay readable. Images: `docs/screens/before-after/colourblind-*.png`.

## 22. Vercel is the main link (9 Dec 2026)
- **Owner's instruction:** Vercel is linked to the repo and shows Direction A at https://trendautopsy.vercel.app; make it the main link. Verified 9 Dec: the root, `og.png`, `favicon.svg`, `apple-touch-icon.png` and `style.css` all return 200 there and the page carries "Powered by CoinGecko".
- **Changed:** `og:url`, `og:image` and `twitter:image` in `site/index.html`, plus README, `docs/SHARE.md`, `docs/STATUS.md` and `scripts/site_url.txt` (the health check now reads the Vercel address). GitHub Pages stays up as a backup.
- **Speed:** owner will run PageSpeed on the Vercel link and send the number; no further speed work until then. Impeccable update and doctor are skipped until after 15 Dec.

## 23. Builder Kit compliance and CoinGecko attribution (10 Dec 2026)
- **Checked against** the hackathon's "What to submit" list (`docs/HACKATHON_BRIEF.md`) and https://brand.coingecko.com/resources/attribution-guide (read 10 Dec). Only `site/`, README, `.env.example` and docs changed; the collector, data and frozen method were not touched.
- **README:** setup steps, env names, a table of every CoinGecko endpoint the deployed collector calls (trending_pools, pools/multi, tokens/multi, megafilter, /key) and what each is for, a Solana section (solana network, pool and token addresses, Solscan links; the RPC cross-check is stated as not built), three phone screenshots of the live Vercel site in `docs/screens/readme/`, and the live link. The old README listed "new pools, OHLCV and liquidity events", which the deployed collector does not call; removed.
- **Attribution fixes:** the header "Powered by CoinGecko" is now a link (it was plain text); the footer uses the official CoinGecko API lockup (unmodified, from the brand kit zip) with "Data powered by", linked to coingecko.com/en/api with the optional UTM; added "On-chain data provided by GeckoTerminal" because pool data is onchain data from GeckoTerminal. No wording implies a partnership or endorsement (guide's "Don'ts"). Exact text "Powered by CoinGecko" stays at 12 px in the header of every page (API terms clause 4.4, 10 px or more).
- **New footer line on every page:** "Statuses and results are computed by Trending Autopsy from CoinGecko data. They are not CoinGecko fields."
- **Test changed, with reason:** the footer test pinned the old text link; it now checks the logo link, the new lines, and a separate check that the exact header credit stays a link at 12 px.
- **Not done:** the guide's logo usage page (clear space, minimum size) was not read; the logo is shown unmodified at 22 px high. The kit's own README for judging was not available beyond the brief.

## 24. Clarity redesign: dark, plain words, one story (10 Dec 2026)
- **Goal (owner):** a first-time visitor, even a non-crypto one, knows what this is, why it matters and what to tap within 5 seconds. Only `site/`, `docs/design/` and docs changed. Collector, data, contract and the frozen method are untouched; no data rule was relaxed (no early overall result, "Powered by CoinGecko", the "not CoinGecko fields" footer line).
- **Evidence:** first screens of Bybit, Binance, DEX Screener, GeckoTerminal, Phantom and Solana Pay at 360 and 1280 px, plus ours before and after, in `docs/design/clarity/`; findings in `docs/design/clarity-notes.md`. solanapay.com does not exist; `solana.com/solanapay` was used. Three sites were fetched through Firecrawl because this machine could not reach them (no bot-protection bypass). `docs/design/newcomer-notes.md` did not exist yet.
- **Words:** every jargon term replaced or explained (`docs/design/jargon-audit.md`): pool to coin, liquidity to "money inside", lookalike to "comparison coin", main group to "Counted / Shown, not counted", check/read to "check-in / done", sealed to "locked", case numbers dropped. Tabs are now Coins / Answer / How it works. One "What do these words mean?" box on every page.
- **Page order:** what (headline + one sentence, `docs/design/home-copy.md`, my draft) then trust (live pill, lock badge, method link) then the main button, then "How it works" (three drawn icons), then one example coin with raw dollar readings, then the button again, then the list. **Deviation from the plan:** the button also sits in the hero so the first screen shows what to tap.
- **Example coin rule (outcome-blind, Amendment item 6):** a counted coin with the most check-ins done so far, earliest first on ties, never chosen by what its readings did. The caption says so. Tested in `storyPick` tests.
- **Look:** deep navy-black, one cyan-to-blue accent on the main button, Sora (self-hosted, one 25 KB file; Space Grotesk was dropped as the detector flags it as overused), system sans for body. CSP gained `font-src 'self'`. `og.png` rebuilt in the new look (`docs/design/og-source.html`).
- **Checks:** axe at 360 px on all four pages: 0 violations (one sticky-tab-overlap false alarm on a short page while scrolled to the very top). Contrast computed: body text 14 to 18:1, muted 8.8:1, button label 5.1:1 minimum. No tap target under 44 px. Impeccable detector: one warning, the soft glow under the main button (kept on purpose, one per page).
- **Tests changed, with reason:** the model's user-facing strings changed (badges, progress, next-check, banners, verdicts, seal text, "Start" for "Entry", live line, "Unnamed coin") and the CSP gained `font-src`; each pinned assertion was updated to the new wording, none loosened. New tests cover `storyPick`.
- **Speed:** adds one 25 KB font file (swap, no layout wait). Owner's PageSpeed number is still pending.

## 25. Critique fixes and DESIGN.md rewrite (10 Dec 2026)
- **Critique (Impeccable, two isolated assessors):** design review 28/40 and detector scan. Fixed: hero sentence now says the study compares coins with similar ones that did not trend; example-coin caption says one coin is not the answer; chart labels now render at 12px or more on phones (they were 10.4px); control borders raised to 3.9:1 (`--edge`); missed mark drawn in CSS instead of a "×" glyph; lock badge spacing; page min-height cut; desktop button width capped; the main button now moves focus to the list heading; "Counted toward the answer" wording matches the badge; social-image alt text describes the new image.
- **Kept on purpose:** the gradient button and its glow (owner's brief asked for one glowing accent; the detector's two warnings are this button). The example coin's dollar chart stays because the owner asked for it; the critique rates that a P1 risk (a dramatic coin implies an answer) and I softened it with the caption and hero sentence, but removing the chart is the owner's call.
- **Checked and not changed:** "a zero reading shows as no figure". Under the locked method a stored zero is `zero_invalid` (METHODOLOGY section on valid readings), so the site is right.
- **Not built (new features, owner to decide):** sort and filter on the list, a "cite these counts" block before 15 Dec, the age on each card.
- **DESIGN.md** now describes the dark design; the light direction is archived in `docs/design/archive/`.

## 26. Website rebuild from the owner's brief (10 Dec 2026)
- **Brief:** `docs/WEBSITE_BRIEF.md` overrides DESIGN.md on layout, pages and wording; data rules unchanged. Structural model studied first: https://solapay-ng.vercel.app (screenshots in `docs/design/clarity/solapay-ng-ref-1366.png` and `-360.png`): centred hero with gradient key words, two buttons, a row of three numbers, a three-column card grid, a closing call to action, a thin footer.
- **Built:** landing page (hero, three live numbers, Watch / Compare / Reveal cards, one real coin as bars, "The big answer: 15 Dec" with a live countdown, closing button), tracker (search, All / Counted filter, 3-column grid on desktop, 1 column on phone, each card shows dollars at the start and at the latest check), coin page (one plain sentence, one bar per check-in with nothing joining them, comparison count, GeckoTerminal and Solscan links), answer page (countdown, what will be published), how it works. Old hash links (`#board`, `#finding`) still work.
- **Deviations from the brief, with reasons:** (1) "get notified" became "Add 15 Dec to my calendar" because the site has no accounts or alerts (PRODUCT.md, Not building). (2) "Powered by CoinGecko" moved from the header to the footer of every page (the brief says footer attribution), still a link, 14 px. (3) Body font is the system sans, so only one web font (Sora) downloads.
- **Data rules held:** the coin sentence and the tracker cards show two raw dollar readings side by side; nothing computes or shows a difference, percentage, arrow, colour or outcome word (a test checks the sentence for such words).
- **Tests changed, with reason:** routes (home is now the default; `#tracker`, `#answer` added), the attribution test (credit now in the footer, 14 px), plus new tests for the countdown and the coin sentence.
- **Checks:** axe at 360 px on all five routes: only a "region" notice on the status strip, fixed by labelling it; every tap target at least 44 px; no horizontal overflow. 158 tests pass.

## 27. Scoring script and result figures (11 Dec 2026)
- **What:** `analysis/scoring.py` (rules), `scripts/score.py` (reads the study rows, writes the one result row, saves the full report), `tests/test_scoring.py` (synthetic rows only), migration `20261211120000_result_figures.sql` (adds the figures the method requires to `result_rows` and remakes `result_v`), `.github/workflows/score.yml` (two tries on 15 Dec, 01:20 and 03:30 UTC).
- **Why now:** amendment item 4 allows this script after the freeze tag only if it is committed by 12 Dec 23:59 UTC, implements only written rules, is tested on synthetic data, and no real outcome has been viewed. No study reading was queried while writing it; the frozen `analysis/estimator.py` and `analysis/identification.py` are unchanged.
- **Guards:** the real path refuses to run outside 15 Dec 01:15 to 06:00 UTC (no override), stops if a result row exists, and never prints the database address. `--synthetic` rehearses the whole path on made-up rows.
- **Implemented:** primary token collapse (L40, Entries 1 and 3), pool drop and migration share (L116, item 28), control censoring (item 11), weights and comparable sets with 5,000 resamples, seed 20261215 (item 23), Unknown per arm and the 15% label (item 24), claim rule (item 5), the 24h outcome and the Holm family of three (items 25, 32), dose-response by rank (item 30), and the sensitivities of items 11, 18, 26, Entry 3, L145, L146, L149 and L150.
- **Choices where the text left room (stated, not tuned):** the L146 lateness check drops a matched set if any counted check of its trending pool or controls was taken more than 15, 30 or 60 minutes after it was due; L149 "top 1%" drops sets whose trending pool's L(t0) is above the 99th percentile of trending L(t0); L150 measures the gap from the previous scheduled run with all 15 list pages read, and drops events with no earlier such run; dose-response uses every trending pool of the primary cohort with its counted collapse (seed 20261215, 2,000 resamples).
- **Not computed, stated:** L122 and L123 need pool balances, which are kept only inside the stored raw responses; they stay in the Holm family as p = 1 (item 32). Screened controls (L148) need 1h transaction counts, not in the tables the run reads. Placebo not run (item 22).
- **Checked:** 171 Python tests and 158 site tests pass. The migrations were applied to a throwaway local PostgreSQL 16, made-up rows were loaded into the real table shapes, and the real database path was run with the clock set to 15 Dec 02:00 UTC: it wrote one row, a second run stopped, and the anonymous role saw no row before the reveal time.
- **Second review:** the Gemini bridge was not available in the session that wrote this; the owner decides how it is reviewed before merge.

## 28. Window 2 and the 31 Dec stop (11 Dec 2026, draft; superseded by item 31 and the rolling rules of 12 Dec)
- **Owner's instruction (11 Dec):** keep the watcher running to 31 Dec, and run a second study window that is counted on its own. Written up as a draft in `docs/WINDOW_2.md`; it needs the owner's approval before 16 Dec 00:00 UTC.
- **Code:** `schedule.ts` adds window 2 (entries 16 Dec 00:00 to 27 Dec 23:59:59 UTC) beside window 1; `select.ts` stops lookalike censoring from changing window-1 rows after 15 Dec 01:00 UTC; `supabase/ops/extend_to_31dec.sql` moves the stop to 31 Dec 01:10 UTC; the site shows a "Window 2" badge and says collection ends 31 Dec; the health check runs to 31 Dec.
- **Not changed:** the 15 Dec scoring script and its run, every window-1 rule, the call guard.
- **Not built yet:** the window-2 counting run (due before any window-2 outcome is viewed, and before 31 Dec). No database test of the censoring freeze was run here (no local Supabase stack in this session).

## 29. Coin links and pool creation time (11 Dec 2026)
- **Owner's instruction (11 Dec, from a tester's feedback):** show each coin's own links (website, X, Telegram), and how much went into the pool when it was created.
- **Built:** the coin page reads `GET /networks/solana/pools/{address}/info` from GeckoTerminal's keyless public API in the visitor's browser, once per coin, and shows the non-SOL token's website, X, Telegram and Discord links. Each link is checked for shape (https only, no login parts, handles by pattern, Discord on discord.gg or discord.com only) and labelled "not checked, not advice". CSP `connect-src` adds `https://api.geckoterminal.com`. If the read fails, the page says so and points to the GeckoTerminal link already there. Not stored, not scored, no sentiment or score.
- **Pool money at creation: not built.** CoinGecko's pool data (`/onchain/networks/{network}/pools/{address}`, docs read 11 Dec) gives the pool's current money (`reserve_in_usd`) and its creation time, but no figure for the money put in at creation. Rebuilding it would mean reading each pool's first deposit on Solana and decoding it per exchange, which can't be made reliable before 15 Dec. Instead the coin page now shows **Pool created** (entry time minus the age at entry), which the stored data already supports.
- **Unverified:** whether GeckoTerminal's public API answers browser requests from this site (its cross-site rules could not be tested from the build machine). The page fails quietly if not.
- **Study untouched:** collector, scoring, views and the 15 Dec method are unchanged.

## 30. Results section shows study progress, not a bare lock (12 Dec 2026)
- Owner's ask: the "results are locked until 15 Dec" badge read to visitors as if results existed and were being hidden.
- The home page band ("The study so far") and the results page now show live counts from board_v: trending coins in the main group, comparison coins, and how many have finished their 72 hours (a coin is finished when none of its check-ins is still not yet due, read or missed), with a progress bar, one line on entry and timing, and the 100-comparison early-read line with the real count.
- No outcome is shown: nothing compares a reading with another (amendment item 6). Tests check the progress text carries no outcome words and no percentages.
- Badge reworded to "Counted once, on 15 Dec 2026, 01:15 UTC" with a clock icon, plus one line on why we wait (rules fixed 8 Dec, one count). Meta descriptions follow.
- No Gemini review: the gemini-bridge is not reachable from the cloud session; the change touches site/ and tests only.

## 31. Rolling rules v1 (12 Dec 2026)
- **Owner's instruction (12 Dec, 07:57 and 07:59 UTC):** build the rolling-answers rules, with window 2 opening 15 Dec and window 1 kept separate; and make them a proper sequential design (power calculation, alpha spending, a Solana memo fingerprint).
- **Written:** `docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md` (items 1 to 15), `analysis/sequential.py` (power and Lan-DeMets O'Brien-Fleming boundaries, by numerical integration, checked against gsDesign's published values in `tests/test_sequential.py`), `RULES.md` (what is in force). Review that led here: `docs/RULES_REVIEW_2026-12-12.md`.
- **Window 1 untouched**, except that `scripts/score.py` now reads window-1 rows only (`t0 <= 11 Dec 23:59:59 UTC`), so window-2 rows written after 15 Dec 01:15 UTC can't enter the count or its snapshot hash. Allowed by item 4 (committed before 12 Dec 23:59 UTC, implements item 2). The scored figures were already window-1 only (`in_window`).
- **No outcome viewed:** window 1 is sealed; window 2 has no data. Power inputs use assumptions and one count (78 lookalikes for 27 sets), not outcomes.
- **statsmodels not used:** the package index can't be reached from this session; the same formula (Cohen's h, NormalIndPower) is written with the standard library and tested by hand values.
- **Gemini review:** not done; the gemini-bridge runs only on the owner's machine.
- **Built on 12 Dec:** `analysis/rolling.py` and `scripts/rolling_publish.py` (coin results hourly, scoreboard daily, nothing before 15 Dec 01:15 UTC, window 1 only after its result row is public); migration `20261212090000_rolling.sql` (`coin_results`, `scoreboard_rows`, write-once, window-1 rows hidden until the window-1 reveal); `.github/workflows/rolling.yml` (hourly at :20, needs `SCORING_DB_URL`). Collector: the 11 Dec window-2 draft (commit 43174e3) taken over with window 2 moved to start 15 Dec 01:15 UTC; window 1 frozen from 15 Dec 01:00 UTC. `docs/WINDOW_2.md` now points to the rolling rules.
- **Checked:** Python and site tests; the database tests (`tests_db/`, including two new ones: a pool seen between the windows is never enrolled, and after 15 Dec 01:00 a listing never censors a window-1 lookalike, which fails if the freeze line is removed) against a throwaway local PostgreSQL 16; the new tables' rules against the same database.
- **Not possible from this session:** pushing the git tag (refused by the session's proxy); installing statsmodels or psycopg (no package index).

## 32. "Checked on Solana" panel (12 Dec 2026)
- What: each coin page, and the page for any Solana pool address, reads the coin straight from a
  public Solana node: mint authority, freeze authority (and a Token-2022 permanent delegate), the
  10 biggest holders' share with the pool left out, and the pool's own vault balances beside
  CoinGecko's reported pool value. Vaults come from the pool account's bytes (PumpSwap, Raydium
  AMM v4, Raydium CPMM layouts), trusted only when the two coin addresses there match the pool's
  coins; free public nodes refuse the "all accounts of an owner" lookup, so that is not used.
- Top-10 holders line: switched off on the owner's choice (12 Dec), because free public nodes
  refuse `getTokenLargestAccounts` from browsers. Code and tests stay; `HOLDERS_ENABLED` turns it
  back on once a node with a key is set.
- Where it runs: in the visitor's browser (`site/solana.js`). Why: no server, secret or database
  write to add; every number is fresh; anyone can watch the calls in the browser's network tab.
  Cost: a busy public node can refuse; each line then says it could not be read, and a second node
  is tried first.
- Display only. It reads current chain state, is not stored, and never enters `scripts/score.py`,
  the rules or the 15 Dec count. Lookalike coins are not shown before the count, as before.
- Not checkable from the build machine: its network cannot reach Solana nodes, so the parsing is
  tested against the response shapes in Solana's RPC documentation, and the live page is checked
  in a browser after deploy on a pool that is not in the study.

## 33. More scheduled tries for the count and the publisher; a secret check (14 Dec 2026)
- Seen: between 12 and 14 Dec GitHub ran the hourly `rolling` and `smoke` jobs only 3 times each
  in about 48 hours. With two scheduled tries, the 15 Dec count could miss its 01:15 to 06:00 UTC window.
- Done: `score` tries every 10 minutes from 01:15 to 05:55 UTC on 15 Dec; a try after the count
  stops with "already scored" and now shows green. `rolling` tries every 15 minutes. Both scripts
  were already insert-once, so extra tries cannot write a row twice. No rule, threshold or query changed.
  Known side effect, already true with hourly runs: a coin row is frozen when first written, so
  publishing sooner can show a lookalike as "no drop" where a later run would show "censored".
  A try that GitHub delays past 06:00 UTC is refused (red) even after a good count; that is not a failure.
- Added `scripts/db_check.py` and the `dbcheck` workflow: connects with `SCORING_DB_URL`, asks
  Postgres to plan (EXPLAIN, never run) every read and insert of both scripts, checks insert
  rights, and checks row-level security does not apply to the role (with RLS on, the count would
  read 0 rows and be refused on insert, while a plain EXPLAIN still passes).
  It reads no study rows and never prints the database address.
- Review: a fresh Claude reviewer read the diff. Gemini did not (its bridge runs only on the owner's laptop).
