# Progress: what is done, what is not (Long Tail entry)

Updated 15 Dec 2026, 07:40 UTC. Submissions close 15 Dec 2026 around 23:59 UTC (Earn page
countdown read 14 Dec 17:40 UTC: 1 day 6 h 25 min left). Winners named 22 Dec.
Update this file after every step. `[x]` done, `[ ]` not done, `(you)` only the owner can do it.

## Hackathon requirements (Earn listing, read 14 Dec)
- [x] Live app: https://trendautopsy.vercel.app (backup: GitHub Pages). Loads, shows "Powered by CoinGecko".
- [x] Public GitHub repo.
- [x] Demo video under 3 minutes, public on YouTube: https://www.youtube.com/watch?v=fpYup9JoX6A (2:24).
- [x] README: setup steps, `.env.example` with no real keys, "How the CoinGecko API is used",
      "How Solana is used", 4 screenshots (12 Dec), built from 1 Dec (no older project).
- [x] CoinGecko attribution on every page.
- [x] No keys in the repo; no invented results (results stay sealed until the count).
- [ ] (you) Submit on Superteam Earn. Text ready in `docs/SUBMISSION.md`.

## The study
- [x] Collector runs every 15 min: 96 of 96 runs OK in the 24 h to 14 Dec 17:30 UTC.
- [x] Window 1 closed to new coins 11 Dec 23:59 UTC; all 29 coins finished their 72 hours.
- [x] Window 2 set up: collector v16 live, timer runs to 31 Dec 01:10 UTC.
- [x] Scoring script, result tables and coin-result tables in the database (columns checked 14 Dec).
- [x] Every read and insert of the scoring run and the rolling publisher plans without error
      (EXPLAIN, never run, as the table owner, 14 Dec). Row-level security does not apply to the owner.
- [x] Scoring workflow now tries every 10 min from 01:15 to 05:55 UTC on 15 Dec (was 2 tries;
      GitHub ran the hourly jobs only 3 times in 48 h).
- [x] Rolling publisher tried every 15 min (was hourly) for the same reason.
- [x] New `dbcheck` workflow tests the `SCORING_DB_URL` secret without reading study data
      (connects, plans every query, checks insert rights and row-level security).
- [ ] (you) **Add the `SCORING_DB_URL` repository secret.** `dbcheck` ran 3 times on 14 Dec
      (18:25 to 18:35 UTC) and each time said the secret is not set for GitHub Actions. Without it
      the 15 Dec count cannot run. Steps in `docs/STATUS.md`. Then run `dbcheck` again.
- [ ] 15 Dec 01:15 to 06:00 UTC: window-1 count. **Did not run.** GitHub started none of the 29 tries,
      and the secret was still missing at the last check (14 Dec 18:00 UTC). Under amendment item 4 the
      window-1 result is now stated as pending; it is not counted later.
      Backup if GitHub drops every try: open Actions, pick `score`, press Run workflow before 06:00 UTC.
      A try that GitHub delays past 06:00 UTC shows red even after a good count; that is not a failure.
- [x] Site change for the pending state: branch `pending-15dec` (tests pass). Not on the live site yet.
- [ ] (you) Merge `pending-15dec` so the live site stops saying the count is coming.
- [ ] Window 2 coin results (from about 18 Dec) still need the secret and GitHub's timed jobs to fire.

## Product
- [x] Tracker, coin pages, answer page, how-it-works page.
- [x] "Checked on Solana" panel: reads each coin straight from a public Solana node.
- [x] Coin results with lookalikes and daily scoreboard, locked until 15 Dec 01:15 UTC.
- [ ] (you) One real reader quote (a Solana newsletter writer) for `docs/EVIDENCE.md`. Optional.

## Second review
- [x] Fresh Claude reviewer on the 14 Dec changes (not Gemini: the Gemini bridge runs only on your laptop).
- [ ] (you) Gemini review on your laptop, if you want it before submitting.
