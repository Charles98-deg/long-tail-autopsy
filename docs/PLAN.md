# Trending Autopsy: build plan v0.2 (gate, methods, verification, day by day)

Prepared 2026-12-01. Submissions close **2026-12-15 23:59 UTC**. Track: Analytics, Data & Media. Solo, about 8 h/day.
Study design: `METHODOLOGY.md` v0.2. Code: `trending-autopsy/` (25 tests pass on synthetic and fixture data).

## 0. Update: key received (1 Dec, evening)

- Primary source is now `pro`. The keyless findings below remain true but only matter as a fallback. Gate item 6 (rate-limit failure) is retired.
- Confirm the plan with the `/key` endpoint (`scripts/check_key.py`): it prints plan, per-minute limit and credits, never the key.
- **Setup for Claude Code** (from the hackathon brief and Coingecko docs): `npx skills add coingecko/skills -g -y`; `claude mcp add --transport http coingecko https://mcp.pro-api.coingecko.com/mcp` (authenticate with `/mcp`); `claude mcp add --transport http coingecko-docs https://docs.coingecko.com/mcp`; and the official Solana MCP `claude mcp add --transport http solana-mcp https://mcp.solana.com/mcp`. `scripts/setup_claude_code.sh` runs all four. See `docs/SETUP_CHECKLIST.md`.
- **New risk:** the access terms forbid sharing the key or reselling Coingecko data. Do not publish raw API responses until Coingecko confirms it is allowed. Publish code, derived aggregates and hashes only.
- **The key ends 31 Dec**, so the public site must be built from stored snapshots, not live calls.

## 1. What reading the raw docs changed (done today)

| Finding (source: Coingecko docs pages read 2026-12-01) | Consequence |
|---|---|
| Keyless API: about 5 calls/min per shared IP, "not suitable for scheduled polling", not recommended for production | Keyless is only a bridge until the key arrives. A GitHub Actions runner shares IPs, so 429s are likely (unverified). The collector backs off and labels every snapshot `keyless` or `pro`. |
| `pools/multi` takes up to **50** addresses, **Analyst+ only** | Outcome tracking at scale needs the key. Keyless uses single-pool calls (**unverified** that keyless allows them). My earlier budget assumed 30 addresses; the real cap is higher. |
| Trending rank = user engagement + market activity + pool security (liquidity, honeypot checks) | List membership is a bundle with a safety screen, so controls are not clean. Added screened controls, a pre-t0 placebo and a rank dose-response check; renamed the estimand. |
| `new_pools` lists pools created in the past 48 h, 20 per page, more than 10 pages needs Analyst+ | It only shows the newest pools. If Solana creates pools fast, older age groups may have **no reachable controls**. New gate item and a pre-registered rule for frame depth A. |
| `reserve_in_usd` and `pool_created_at` are in the docs example responses (as a string and an ISO time) | The fields exist in the docs; a **real Solana** response is still unseen (the sandbox cannot reach the API: proxy returned 403). |
| Trending `duration` options: 5m, 1h, 6h, 24h; `include_gt_community_data` flag exists | Fallback order for list duration pre-registered (24h, then 6h, then 1h). |
| OHLCV: max 6 months per call; Analyst history from Sept 2021 "depending on pool tracking start" | The price outcome is feasible over a 3-day window. |
| Non-graduated launchpad pools carry a `launchpad_details` object | Excluded from eligibility. |

## 2. Call budget (assumptions flagged)

> Superseded by the key: with 500 RPM (unverified until the docs MCP and `/key` confirm), a 10-page trending sweep every 15 min is about 960 calls/day, plus polls via `pools/multi`. The keyless-lean numbers below are kept as the fallback budget.

Design: trending pages 1-2 every 5 min (2 x 288 = **576/day**); control frame `new_pools` pages 1-3 every 30 min (3 x 48 = **144/day**); outcome polls at +1, 6, 24, 48, 72h, one call per pool on keyless.

| Treated pools per day (ASSUMED) | Pools tracked (treated + 3 controls) | Re-poll calls/day | Total/day | Per minute | 13 days |
|---|---|---|---|---|---|
| 10 | 40 | 200 | 920 | 0.64 | 11,960 |
| 20 | 80 | 400 | 1,120 | 0.78 | 14,560 |
| 40 | 160 | 800 | 1,520 | 1.06 | 19,760 |

Keyless ceiling is about 5/min (7,200/day). The design fits, with about 5x margin at 20 treated pools/day. With the key, `pools/multi` (50 per call) makes re-polls negligible and the 500,000-call budget is not binding. **The number of treated pools per day is unknown until data exist.**

## 3. Gate: 3 Dec 18:00 UTC

Collector must be live by **2 Dec 12:00 UTC** (burn-in ends 3 Dec 12:00). Switch to fallback (early holder concentration vs GT Score, same data) if any of these is true:

1. **Too few events:** fewer than 20 new distinct incident pools/day in the top 40 of the 24h list **and** of the 6h and 1h lists.
2. **Frame depth:** pages 1-3 of `new_pools` cover less than 6 hours of pool age, so controls for older ages do not exist. Otherwise record A (section 4 of METHODOLOGY) and continue with the narrower age range.
3. **No controls:** fewer than 3 candidate controls for at least 70% of treated pools.
4. **Pools vanish:** more than 15% of tracked pools stop being returned.
5. **Fields missing or different:** the first real Solana responses fail the schema contract in a way that cannot be fixed in a few hours.
6. ~~Rate-limit failure~~ retired: the key is here. If the key later returns 429s, back off and do not try to work around limits (the access terms forbid it).

Not a kill: key arriving late (only the liquidity-events mechanism check waits). If the key has not arrived by **5 Dec 12:00 UTC**, email support@coingecko.com, subject "[Hackathon] key not received".

**If criterion 1 fails, the honest fallback is real.** The most likely failure is that the top of the Solana 24h trending list is dominated by older pools. That is unverified, and the gate exists to find out in 2 days rather than 10.

## 4. Methods and tools

| Need | Tool | Why |
|---|---|---|
| Time to collapse with censoring | Kaplan-Meier on the 5-point poll grid (`analysis/estimator.py`, numpy) | Handles pools lost mid-window; no heavy dependency |
| Uncertainty | Bootstrap resampling matched sets | Preserves dependence inside a set |
| Robustness | Cox stratified by set (`lifelines`, to install on your machine; not run here) | Standard check |
| Does the method work? | `analysis/known_answer.py`, `tests/` | Planted effects on synthetic data |
| Identification | `analysis/identification.py`: placebo, dose-response | Detect failed matching |
| Collection | `collector/poll.py`, `collector/run_once.py`; GitHub Actions cron | Off your laptop |
| Contract | `collector/schema.py` | Fails loudly if fields change |
| Storage | Raw JSON, never overwritten, source-labelled; Parquet and DuckDB for analysis (not yet built) | Rebuildable |
| Onchain check | Solana RPC (`getSignaturesForAddress`, `getTransaction`, `getTokenAccountBalance`) and Solscan | Independent of Coingecko |

**What you run:** key handling, deploying the collector, real API pulls, the final analysis, the RPC cross-check, demo recording, submission.
**What I ran:** the known-answer simulations and tests (results below). **Not run:** any real API call (the sandbox network is blocked), GitHub Actions, the CI workflow, lifelines.

### Known-answer results (synthetic; 300 replications per row; my simulation, not real data)

| Scenario (110 matched sets unless noted) | True diff | Bias | 95% CI coverage | Rejects zero |
|---|---|---|---|---|
| No effect | 0.000 | -0.001 | 0.95 | 0.05 |
| No effect, shared set effect (sd 1.0) | 0.000 | 0.000 | 0.95 | 0.05 |
| +15 points | 0.150 | 0.000 | 0.95 | 0.78 |
| +15 points, shared set effect | 0.124 | 0.000 | 0.93 | 0.70 |
| +15 points, 10% random loss | 0.150 | -0.006 | 0.95 | 0.74 |
| +15 points, 10% informative loss | 0.150 | -0.008 | 0.95 | 0.71 |
| +8 points (underpowered) | 0.080 | 0.002 | 0.96 | 0.32 |
| +15 points, 60 sets | 0.150 | 0.003 | 0.96 | 0.51 |

With informative loss, one arm's censored estimate is biased low (0.346 vs true 0.400) and the "count as collapsed" version is high (0.416), so the truth sits between; the difference between arms is much less biased. Check on the checker: breaking the KM formula on purpose made the hand-calculation test fail.

## 5. Verification checklist (evidence other than me or you)

- [ ] **Public timestamp.** Commit METHODOLOGY.md first; post the commit URL on X.
- [ ] **Raw first.** On first successful Solana call, diff the real response against `collector/schema.py`; fix the schema, record in the Changelog. Anything unfixable triggers gate item 5.
- [ ] **Onchain cross-check.** 50 random pools (25 treated, 25 control), stratified by DEX. Tolerances: creation time within 2 minutes of the first onchain transaction; collapse yes/no agreement at least 90% against vault balances or remove-liquidity transactions. Publish every disagreement.
- [ ] **Placebo and dose-response** reported even if uninteresting.
- [ ] **Clean-clone CI.** `.github/workflows/ci.yml` (written, **not yet run**). Pass = `make test` and `make demo` succeed on a fresh runner.
- [ ] **Third-party re-run.** One person with no stake clones the repo, runs the README commands on the **derived** dataset (not raw Coingecko responses unless Coingecko allows it) and compares numbers against the published hash.
- [ ] **Confirmation cohort scored once** with the discovery number locked beforehand.
- [ ] **Ask Coingecko** (docs assistant, builders Telegram, support):
  - May we publish raw API responses, or only derived aggregates? (Access terms ban reselling data.)
  - Is any data collected before the key arrived (keyless) acceptable?
  - How exactly is trending ranked, and what is the safety screen threshold?
  - What does `reserve_in_usd` count on PumpSwap and Meteora DAMM v2 pools?
  - How deep does `new_pools` go in practice, and do drained pools stay queryable?
  - Does the keyless API allow single-pool lookups?
- [ ] **Two target-user reviews** (a newsletter writer, a researcher): "Could you cite this number?" and "What is misleading?" Send 8 Dec, due 11 Dec.
- [ ] **One methods reviewer** for METHODOLOGY.md.
- [ ] **Secrets and attribution:** `gitleaks` or manual grep for the key before every push; "Data by Coingecko API" on every data screen.

## 6. Day by day (UTC)

| Date | Work | Done when |
|---|---|---|
| **Tue 1 Dec** | Create repo; commit methodology and code (commands below); post URL; chase the key | Pushed, post live |
| **Wed 2 Dec** | Run `collector.run_once` locally once to see a **real** response; diff schema; fix; add the scheduled workflow; live by **12:00** | Raw snapshots arriving |
| **Thu 3 Dec** | Burn-in ends 12:00; measure events/day, frame depth, controls; **gate 18:00**; record A and the list duration | Go or fallback |
| Fri 4 - Sat 5 Dec | Re-poll scheduler, matching code, outcome tracker on real partial data; liquidity events once the key arrives; RPC check script | Pools tracked automatically |
| Sun 6 - Mon 7 Dec | Site: headline number with interval, curves, autopsy table with Solscan links, methodology page, share cards | Site builds from a snapshot |
| **Tue 8 Dec** | Discovery entries close 23:59; tag `analysis-freeze`; send reviews | Tag pushed |
| Wed 9 - Fri 11 Dec | Confirmation entries; sensitivity grid; 50-pool cross-check; CI green | Cross-check table done |
| **Sat 12 Dec** | Discovery analysis once; README screenshots | Result recorded |
| Sun 13 Dec | Demo video (3 minutes maximum) | Video public |
| **Mon 14 Dec** | 23:59 confirmation analysis once; update site and README | Both cohorts reported |
| **Tue 15 Dec** | Final check; submit by **12:00**; open every link logged out | Submitted |

## 7. Git commands

```bash
mkdir long-tail-autopsy && cd long-tail-autopsy
# extract trending-autopsy.tar.gz here so README.md, collector/, analysis/, tests/ sit at the top level
cp ~/Downloads/METHODOLOGY.md ~/Downloads/PLAN.md .
git init && git branch -M main
git add METHODOLOGY.md PLAN.md
git commit -m "docs: pre-register methodology v0.2 before any data collected"
git add -A
git commit -m "feat: collector skeleton, estimator, known-answer tests, CI"
git remote add origin git@github.com:<your-username>/long-tail-autopsy.git
git push -u origin main
```

Methodology goes in its own first commit so its timestamp precedes the code. Create the empty GitHub repo first. Before pushing, run `git grep -i "x-cg"` and confirm no key appears.

## 8. Unverified claims and how to verify

| Claim | Status | How to verify |
|---|---|---|
| Real Solana responses match the docs example fields | Unseen (sandbox network blocked) | First local run of `collector.run_once` |
| Keyless is usable from GitHub Actions at about 1 call/min | Docs say about 5/min shared; Actions IP behaviour unknown | Run it for a day; watch `polls.jsonl` 429 rate |
| Keyless single-pool lookup exists | Not checked | One test call; ask Coingecko |
| Number of young pools in the top 40 per day | No data | Collector output by 3 Dec |
| Depth of `new_pools` on Solana | No data; any creation rate I mentioned is illustrative | Measure oldest age on pages 1-3 and 1-10 |
| Whether drained pools stay queryable | Unknown | Observe |
| Trending safety screen threshold | Not published in what I read | Ask Coingecko |
| Meaning of `reserve_in_usd` on PumpSwap / Meteora DAMM v2 | Not read | Compare with vault balances in the 50-pool check |
| Analyst plan limits (500 RPM, 500k calls) | From your pasted brief | Check the key's dashboard |
| Liquidity events: Solana only PumpSwap and Meteora DAMM v2; history from May 2026 | Read in earlier session; not re-read today | Re-read the page |
| Bitquery and other prior-art figures | Search excerpts only | Read the sources in full |
| "No prior study of post-trending outcomes" | Absence in a few searches, not proof | Search Dune/X; ask builders group |
| GitHub Actions cron punctuality | Not tested | Log run gaps in week one |
| CI workflow passes | **Not run** | Push and watch |
| Power figures | Method calibration on synthetic data only | Recompute with the observed baseline |
