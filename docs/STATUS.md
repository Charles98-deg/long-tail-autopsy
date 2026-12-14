# Status (updated 14 Dec 2026, 18:10 UTC)

Done / not-done checklist for the entry: [`PROGRESS.md`](../PROGRESS.md).

**The collector runs by itself every 15 minutes.** Switch it OFF (Supabase SQL editor):

```sql
select cron.unschedule('collector-tick');
```

It stops by itself on 31 Dec 01:10 UTC (window 2; `supabase/ops/extend_to_31dec.sql`, run 12 Dec 10:02 UTC).
Live collector: version 16, deployed 12 Dec 09:49 UTC, identical to commit 95ed3e1. Window 1 (entries to
11 Dec 23:59) is frozen from 15 Dec 01:00 UTC; window 2 enrols from 15 Dec 01:15 UTC.
S = 2026-12-08T19:30:01Z. Decisions: `docs/DECISIONS.md`.

## Add the scoring secret (needed before the 15 Dec count)
`dbcheck` says GitHub Actions has no `SCORING_DB_URL` secret (14 Dec, 18:35 UTC).
1. Supabase dashboard, project `trending-autopsy`, **Connect**, **Session pooler**, copy the URI
   (user `postgres.obxkozvwllerfnvrgngh`, host `...pooler.supabase.com`, port 5432) and put the
   database password in place of `[YOUR-PASSWORD]`. Do not use the `db.<project>.supabase.co`
   address: it is IPv6 only and GitHub runners cannot reach it.
2. GitHub repo, **Settings**, **Secrets and variables**, **Actions**, **New repository secret**.
   Name `SCORING_DB_URL`, value the URI. It must be a repository secret, not an environment secret.
3. **Actions**, **dbcheck**, **Run workflow**. Green means the count will be able to run.

## Done
- Collector: 61 scheduled runs from S to 9 Dec 10:30 UTC, all OK, 15 of 15 list pages each time, 15 to 25 CoinGecko calls per run, 0 high alerts.
- Health check `scripts/smoke.sh` and the hourly `smoke` GitHub Action (green runs on 8 Dec 19:50 and 9 Dec 04:45).
- Site (main link, Vercel; GitHub Pages is the backup): https://trendautopsy.vercel.app/ (screenshots in `docs/screens/`).
- `docs/ARCHITECTURE.md` (four diagrams, file-and-line proofs checked against the code) and a README that matches the live system.
- `docs/SHARE.md`.

## Not done
1. Site has had no code or security review, and was not checked on a real phone or against real data in a browser.
2. GitHub drawing of the diagrams is unconfirmed: all four pass Mermaid's parser, but my automated browser could not render even trivial diagrams. Please open the architecture page once.
3. 15 Dec scoring run: script, result tables and migrations are live (columns checked 14 Dec).
   The `score` workflow now tries every 10 minutes from 01:15 to 05:55 UTC, and the new
   `dbcheck` workflow tests the `SCORING_DB_URL` secret without reading study data.
4. Solana check: built (coin pages, `site/solana.js`, DECISIONS item 32). The top-10 holders line is off.
5. Lookalike search has not run under load yet (all pools so far were created before S).
