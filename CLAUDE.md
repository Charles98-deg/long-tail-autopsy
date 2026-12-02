# Trending Autopsy: project brief for Claude Code

Read this first, every session. Owner: Shar-le (solo, Nigeria). Goal: **win the Analytics, Data & Media track** of the Coingecko x Superteam "Long Tail" Solana hackathon. Submissions close **15 Dec 2026 23:59 UTC** (aim to submit by 15 Dec 12:00 UTC). This must be a real, working product, not a demo.

## The one question
After a Solana pool enters the top 40 of Coingecko's onchain trending list, does it lose >=80% of its liquidity within 72h more often than a matched control pool that did not trend? Full definitions are in `docs/METHODOLOGY.md` (pre-registered). Plan and gate: `docs/PLAN.md`. Hackathon rules: `docs/HACKATHON_BRIEF.md`.

Product source of truth (scope, design, validation; METHODOLOGY.md wins on study rules): `docs/PRODUCT.md`, `docs/Trending Autopsy PRD (how it works, how it can earn).md`, `docs/Trending Autopsy design from real data and real traders.md`, `docs/Trending Autopsy commercial validation.md`, `docs/VALIDATION_CRITERIA.md`.

## Non-negotiable rules
1. **Never commit, print, log or paste an API key.** The key lives in `.env` (gitignored) and GitHub Actions secrets. Run `git diff --cached | grep -i -E "key|secret|token"` before every commit. A leaked key disqualifies the entry.
2. **Pre-registration discipline.** `docs/METHODOLOGY.md` is committed first, alone. After the analysis-freeze tag (8 Dec) do not change thresholds, cohorts or definitions. Any change before the freeze goes in the changelog table with a reason. Never tune a definition after seeing outcomes.
3. **Never invent numbers.** Every figure shown in the product or README must come from stored snapshots or from a test. Mark anything unverified as "unverified". Fabricated results disqualify.
4. **Attribution:** show "Powered by Coingecko" on every page, 10px or larger (API Terms clause 4.4: "Powered by Coingecko", prominent, font size 10 or larger; verified 2 Dec 2026 against coingecko.com/en/api_terms, version of 5 Sept 2025). The old "Data by Coingecko API" wording is retired; METHODOLOGY L11 follows with v0.5 draft Entry 4. The hackathon attribution guide itself is not re-checked; check it before submission.
5. **Do not work around rate limits** and do not request extra keys (access terms). Back off on 429.
6. **Do not publish raw Coingecko responses** (resale/redistribution terms; unverified whether allowed). Publish code, derived aggregates and hashes.
7. **Solana must be used meaningfully**: onchain cross-check of a random sample of pools against Solana RPC/Solscan (tolerance stated in METHODOLOGY), plus the Solana MCP for developer docs. Do not claim Solana integration that is not built.
8. **Build for the key ending 31 Dec**: the public site reads stored snapshots, not live Coingecko calls.
9. **Test first for statistics.** `python3 -m pytest -q` must pass before any commit. Never edit a test to make it pass without saying why.
10. When you change code, give the user the exact `git add / commit / push` commands.

## Tools you should use
- MCP `coingecko` (pro, OAuth via `/mcp`), `coingecko-docs` (ask it exact endpoint/param questions; the docs assistant is the source of truth), `solana-mcp` (Solana developer docs). Tool names are unverified: list them first, do not guess.
- Skill: `npx skills add coingecko/skills -g -y`.
- Coingecko pro base URL `https://pro-api.coingecko.com/api/v3`, onchain under `/onchain/...`, header `x-cg-pro-api-key`. Solana network id: `solana`. Verify any path against the docs MCP before using it.

## Layout
- `collector/`: `poll.py` (rate-limited, immutable raw writes, never stores the key), `schema.py` (fails loudly on drift), `run_once.py` (`trending` or `frame`).
- `analysis/`: `estimator.py` (Kaplan-Meier, matched-set bootstrap), `identification.py` (placebo, dose-response), `sim.py` + `known_answer.py` (calibration).
- `scripts/check_key.py` (plan/limits, never prints the key), `scripts/setup_claude_code.sh`.
- `docs/`: METHODOLOGY, PLAN, HACKATHON_BRIEF, SETUP_CHECKLIST, KICKOFF_PROMPT.

## Known open items (do not assume these are solved)
- The real Solana response shape is unseen: first job is one real call, then diff against `collector/schema.py`.
- `config/major_tokens.json` mints were written from memory: verify each against the chain before use.
- `reserve_in_usd` semantics on PumpSwap / Meteora DAMM v2 are unverified.
- Key plan label and limits are unverified until `scripts/check_key.py` runs.
- Data store, host and front-end stack are undecided (see docs/PLAN.md and ask the owner).

## Gemini is on the team (second reviewer, every change)
Owner's standing rule: Gemini works on this project with Claude Code. Never work alone.
Use the `gemini-bridge` MCP (restricted to the eval folder; the owner approves every send).
First list the bridge's tools; do not guess their names or how it takes input.

When to use it:
- Before every commit touching collector/, analysis/, scripts/, .github/ or docs/METHODOLOGY.md: send the diff for review. Typo or comment-only edits can be batched into the next review.
- Before committing any methodology amendment: ask Gemini to attack the design (selection bias, leakage, ways the result could be an artifact).
- After the 3 Dec gate and after the confirmation cohort is scored: ask Gemini to try to explain the result away.
- Before submission: ask Gemini to act as a judge using the rubric in docs/HACKATHON_BRIEF.md and score each criterion.

Keep it independent:
- Send the spec or diff and the question, not your own conclusion. Ask for problems first, then compare with your own review.
- Ask for: verdict (ship / fix first), numbered issues with file and line, severity, and what evidence would settle each.

Never send: .env or any key, logs, raw Coingecko responses (redistribution terms unverified), personal data. Use schemas, synthetic fixtures or derived aggregates. Scan the packet for keys first.

Disagreements: record every issue and your accept/reject reason with evidence in docs/REVIEWS.md. Neither model decides a factual dispute: settle it with a test, an onchain read, or Coingecko's written answer. If the bridge is unavailable, tell the owner and wait for OK before committing.

## Product direction
Read docs/PRODUCT.md right after this file. It defines the reader, the four surfaces, the hard constraints, the definition of done and the milestones. This is a real product to ship, not a prototype.
