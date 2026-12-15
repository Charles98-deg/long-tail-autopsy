# Superteam Earn submission (Long Tail, Analytics, Data & Media)

Paste these into the Earn form. Track: **Analytics, Data & Media**. One project, one track.

**Project name**
Trending Autopsy

**Live app**
https://trendautopsy.vercel.app

**GitHub repo (public)**
https://github.com/charles98-deg/long-tail-autopsy

**Demo video (2:24, YouTube)**
https://www.youtube.com/watch?v=fpYup9JoX6A

**One line**
Do young Solana coins lose their money more often after they trend on CoinGecko? Trending Autopsy follows every one for 72 hours next to lookalike coins that did not trend, and counts the difference.

**Description**
When a young Solana coin shows up on CoinGecko's onchain trending list, people ask whether it is about to be drained. Trending lists show what is hot now, never what happened to the coins that trended before.

Trending Autopsy answers with a fair comparison:
- Every 15 minutes a Supabase function reads CoinGecko's Solana trending pools.
- A young coin (48 hours old or less) enters the study the first time it reaches the top 40. At that moment up to three lookalike coins that never trended (same exchange, age band and size band) are picked with CoinGecko's onchain megafilter.
- The money in every coin and lookalike is read again at 1, 6, 24, 48 and 72 hours. A coin "lost most of its money" when both its pool and its total money across pools are down 80% or more.
- The rules were written and frozen (git tag `analysis-freeze`, 8 Dec) before any result existed. The first window (29 trending coins, 78 lookalikes) had one fixed count time, 15 Dec 01:15 to 06:00 UTC. That count did not run, because of a setup fault on my side (the scoring job had no access to the database). The rules say a failed count is stated as pending, so window 1's result is pending and will not be counted later; no outcome of those coins has been computed or shown.
- A second window opened on 15 Dec 01:15 UTC under the rolling rules of 12 Dec: each new coin gets its own result when its 72 hours end, and a scoreboard updates daily; a firm yes or no is allowed only at three fixed checks, so looking every day keeps the false-alarm chance at 5%.
- Every coin page is also checked straight on Solana: mint and freeze authority and the pool's own vault balances, read from a public Solana node in the visitor's browser, next to CoinGecko's figure.

Who it is for: Solana newsletter writers and researchers who want a number with a method behind it, and traders who see a coin trending and want to know how coins like it ended.

**How the CoinGecko API is used**
Onchain trending pools (which coins enter, and their rank), pools/multi and tokens/multi (money in each pool and across all the coin's pools at every check), megafilter (finding lookalikes), and /key (daily budget). The data decides everything the product shows. Attribution: "Powered by CoinGecko" on every page.

**How Solana is used**
Every coin is a Solana pool. Each coin page reads the coin's mint account and the pool's vault accounts straight from Solana RPC (PumpSwap, Raydium AMM v4 and CPMM layouts) and shows whether the chain agrees with CoinGecko, with Solscan links.

**Built during the hackathon**
Yes. First commit 1 Dec 2026; no older project.

## Before you press submit
1. Open the live app on your phone and check it loads.
2. Open the video link while signed out (or in a private tab) and check it plays.
3. The answer page says window 1 is pending (once the pending-15dec change is merged). That is the honest state; submit anyway before about 23:59 UTC.
