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
