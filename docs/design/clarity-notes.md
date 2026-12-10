# Clarity notes: first screens of seven sites (10 Dec 2026)

Screenshots: `docs/design/clarity/<site>-360.png` and `-1280.png`, first screen only, no scrolling. We borrow trust cues, not trading screens.

**How the shots were taken, honestly.** This machine could not reach Bybit, Binance or solanapay.com (no DNS answer), and DEX Screener showed a Cloudflare "verifying you are not a bot" page. I did not work around either. Bybit, Binance and DEX Screener were captured through Firecrawl's public page fetch (a different network, no bypass); GeckoTerminal and Phantom were captured locally. **solanapay.com does not exist for anyone I could test** (Firecrawl also got "DNS resolution failed"); the official Solana Pay page is `solana.com/solanapay`, which redirects to `solana.com/developers/docs/tools/solana-pay`, so that is what I show. Mobile shots use a phone user agent at 360 px. Location and cookie pop-ups appear because the fetch came from a US address; I note where one covered the first screen.

**Missing input.** `docs/design/newcomer-notes.md` (your testers' words) did not exist when I did this, and neither did `docs/design/home-copy.md`. The hero text is my draft, saved in `docs/design/home-copy.md`. Send both and I will adjust.

## The four questions, per site

| Site | What is this? | Why care? | Can I trust it? | What do I tap? |
|---|---|---|---|---|
| **Bybit** (light) | Answered in words: "One place to grow, spend, and move your money", then the line "Deposit · Earn · Trade · Invest · Spend · Withdraw". | Implied: one account for everything. No proof on screen one. | Weak at 360 px (a live price table, no numbers about people or money). At 1280 px a row of stats appears: 91M users, 22B+ volume, 3,481+ coins. | Very clear: an email box and an orange "Sign Up" button. |
| **Binance** (dark) | Answered once the pop-up is closed: "The World's Leading Cryptocurrency Exchange". | Not answered. It shows size, not benefit. | Strongest cue of the set: a huge "339,141,565 USERS TRUST US" counter, a public reserve wallet and Proof of Reserves links further down. | "Sign Up", but at 360 px a region pop-up ("Visit Binance.US") covers the whole first screen. A trap to avoid: nothing may block the first screen. |
| **DEX Screener** (dark) | Not answered. It is a live table with no sentence about itself. Built for people who already know. | Not answered. | Live 24h volume and transaction counts, plus the dark data look. | Rows. The tap is "a coin", with no guidance. |
| **GeckoTerminal** (dark) | Answered in one plain headline: "Decentralized Exchange (DEX) Tracker Tool", then one live sentence with real numbers (48.02M transactions, $9.79B volume in 24 hours). | Not answered; it assumes you know DEXes. | Live numbers on the first screen (222 chains, 2,054 DEXes, 58.9M pools), a dark navy (#111827) calm palette. | Search box and chain chips; at 360 px a "Get the App" banner competes. |
| **Phantom** (light page, dark hero card) | Answered in words: "Your home for trading crypto, predictions, perps, and more". | Implied by the headline only. | Mostly brand: soft glow, rounded shapes. A cookie banner covers the lower half. | One big pill button, "Download Phantom". Best "what do I tap" of the set. |
| **Solana Pay** (docs page, light) | Answered by the title and one definition sentence: "A standard protocol for decentralized payments on Solana." | Answered next: a "Why Solana Pay?" list (fast, cheap, no middlemen). | Quiet: Solana Foundation branding and plain text. | Two small links ("Quick start"); a docs page, not a landing page. |
| **Ours before** (light "case file") | Not answered. The question headline names "pools" and "lookalikes", words a newcomer does not know. | Not answered. | A red seal and "LIVE" line, but the page says nothing about who we are. | The search box, "Find a pool". |

## What worked, across the set

1. **One plain sentence on what it is beats any chart.** Phantom, Bybit and Solana Pay all state it before anything else. DEX Screener does not, and a newcomer is lost there.
2. **Live numbers are the trust cue in the dark sites.** Binance, GeckoTerminal and DEX Screener all show real, moving figures in the first screen. We have the same material: coins being watched, check-ins done, "next check in N minutes". These are our own real counts, never invented.
3. **One obvious button wins.** Bybit (Sign Up) and Phantom (Download) leave no doubt. We give ours a single gradient button, "See all coins we're tracking".
4. **Pop-ups on screen one hurt.** Binance's region pop-up and Phantom's cookie banner both cover the message. We have none.

## Dark-theme trust cues to borrow

- Deep navy-black, not pure black (GeckoTerminal `#111827`; ours `#070B14` with surfaces `#0F1728`). Pure black feels harsh and cheap.
- Bright off-white text (ours `#F3F6FC`, 18:1 on the background) and a muted blue-grey for secondary text (`#A9B6CF`, 8.8:1 on cards). Never grey-on-black.
- **One** glowing accent, used on one thing (Phantom's soft glow on one pill; ours is cyan-to-blue on the main button plus a faint glow behind the headline).
- Rounded cards with a thin 1px border on a slightly lighter surface; green and red kept for data, never decoration.
- A small, calm, live-state pill near the top ("LIVE · watching 33 coins · next check in 2 min") the way GeckoTerminal puts live stats under its headline.
- Public proof next to the claim (Binance's open reserve wallet): ours is the method link, the locked rules (commit hashes on the method page), and the official CoinGecko API logo and GeckoTerminal credit in every footer.

## What we deliberately do not borrow

Trading screens, price tickers, red/green percentage tables, sign-up forms, ads, app-download banners, cookie or region pop-ups, and claims we cannot show (user counts, "best", "trusted by"). Our product is a study, not a venue.

## What changed on our site because of this

First screen now answers, in order: **what** (headline plus one sentence), **trust** (live pill, locked-answer badge, method link), **how** (three icon steps), **why** (one real coin, dollar readings only), **what to tap** (one big button, plus the bottom tabs Coins / Answer / How it works), then the coin list. See `docs/design/jargon-audit.md` for the words.
