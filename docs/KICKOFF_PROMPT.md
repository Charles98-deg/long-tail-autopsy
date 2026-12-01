FIRST: read docs/PRODUCT.md. Before step 1, restate in 8 lines: the reader, the four surfaces, the definition of done, what is NOT being built, and the three hardest constraints. Wait for my OK before any code.

Read CLAUDE.md, docs/METHODOLOGY.md, docs/PLAN.md and docs/HACKATHON_BRIEF.md fully before doing anything.

We are building Trending Autopsy as a real, working, deployed product for the Coingecko x Superteam Long Tail hackathon (Analytics, Data & Media track). Deadline 15 Dec 2026 23:59 UTC. Follow CLAUDE.md rules exactly: no keys in git, no invented numbers, pre-registration discipline.

Work in this order and stop to report after each step:

1. Verify the setup. Run `python3 -m pytest -q` (must pass). List the tools of the coingecko, coingecko-docs and solana-mcp MCP servers (do not guess names). Run `python3 scripts/check_key.py` and tell me only the plan and limits.
2. Ask the coingecko-docs MCP to confirm, with exact paths and params: trending_pools (duration, page, pages above 2), new_pools (pages), pools/multi (max addresses, include params), and whether the pools megafilter can filter by pool creation time. Record the answers in docs/API_NOTES.md with the date. Mark anything it could not confirm as unverified.
3. Make ONE real call to /onchain/networks/solana/trending_pools?duration=24h&page=1 (include=base_token,quote_token,dex). Save the response under data/raw (gitignored). Diff it against collector/schema.py and tell me every field that differs. Fix schema.py and its tests only for real differences, and show me the diff before committing.
4. Check whether reserve_in_usd behaves sensibly for one PumpSwap pool and one Meteora DAMM v2 pool (compare with the pool page or liquidity_events). Report what you found; do not assume.
5. Propose, then wait for my choice on: where snapshots are stored (GitHub data branch, Supabase, or other), where the public site is hosted, and the front-end stack. Give the trade-offs for a 31 Dec key expiry and a 2-week build.
6. After my choice: write the scheduled collector (GitHub Actions or the chosen scheduler) for trending pages 1-10 every 15 minutes plus the frame job, with gap logging, and get it running by 2 Dec 12:00 UTC.
7. Run the 3 Dec gate from docs/PLAN.md section 3 using the collected data and report pass/fail on each criterion with numbers.

Do not start the dashboard until the gate passes.
