# Status (updated 9 Dec 2026, 10:45 UTC)

**The collector runs by itself every 15 minutes.** Switch it OFF (Supabase SQL editor):

```sql
select cron.unschedule('collector-tick');
```

It stops by itself on 15 Dec 01:10 UTC. S = 2026-12-08T19:30:01Z. Decisions: `docs/DECISIONS.md`.

## Done
- Collector: 61 scheduled runs from S to 9 Dec 10:30 UTC, all OK, 15 of 15 list pages each time, 15 to 25 CoinGecko calls per run, 0 high alerts.
- Health check `scripts/smoke.sh` and the hourly `smoke` GitHub Action (green runs on 8 Dec 19:50 and 9 Dec 04:45).
- Site (main link, Vercel; GitHub Pages is the backup): https://trendautopsy.vercel.app/ (screenshots in `docs/screens/`).
- `docs/ARCHITECTURE.md` (four diagrams, file-and-line proofs checked against the code) and a README that matches the live system.
- `docs/SHARE.md`.

## Not done
1. Site has had no code or security review, and was not checked on a real phone or against real data in a browser.
2. GitHub drawing of the diagrams is unconfirmed: all four pass Mermaid's parser, but my automated browser could not render even trivial diagrams. Please open the architecture page once.
3. **Before 15 Dec:** the result view lacks figures the method requires (unknown share per arm and the over-15% label, pool-drop and migration share, pool count per arm). Needs a second migration with the scoring script, due 12 Dec 23:59.
4. Solana onchain cross-check: not built.
5. Lookalike search has not run under load yet (all pools so far were created before S).
