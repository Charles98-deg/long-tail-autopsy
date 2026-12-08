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
