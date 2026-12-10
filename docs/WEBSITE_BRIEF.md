# Website brief: Trending Autopsy

> **Owner brief, 10 Dec 2026. It overrides `docs/DESIGN.md` and any other file on layout, pages and wording.** It does not change the data rules: no outcome labels or percentages before the 15 Dec count, "Powered by CoinGecko" attribution, and statuses marked as ours ("Statuses and results are computed by Trending Autopsy from CoinGecko data. They are not CoinGecko fields."). Structural model: https://solapay-ng.vercel.app (repo github.com/Charles98-deg/solapay-ng).

## Who uses it
1. Crypto traders who see a coin trending: "what happened to coins like this after they trended, and to this one so far?" (daily user)
2. Writers, researchers and the CoinGecko judges: the one fair answer + method.
3. Curious newcomers: must understand in 5 seconds.

## What they do (jobs)
- CHECK A COIN: search a coin and see its money since it trended (start, 1h, 6h, 24h, 48h, 72h, in dollars) plus how many comparison coins it has.
- BROWSE THE TRACK RECORD: recently trended coins, newest first, each showing money at start and at the latest check (dollars).
- GET THE ANSWER: on 15 Dec we publish one answer: of all coins we followed, how many lost most of their money within 3 days vs similar coins that didn't trend. Before then: a countdown and "get notified".

## Pages
- LANDING: top menu (logo, How it works, Answer, bright "Open tracker" button); centred benefit headline "See what happens to Solana coins after they trend." with gradient key words; one-line subtext; 2 buttons (Open tracker / How it works); a row of live numbers (coins followed, check-ins done, days until the answer); 3 cards (Watch · Compare · Reveal); one real coin journey; "The big answer: 15 Dec" section with countdown; final button; footer with CoinGecko attribution.
- TRACKER: search on top, filter (Counted / All), coin cards in a 3-column grid on desktop, 1 column on phone.
- COIN PAGE: one plain sentence ("Started with $37,246. At 24h: $2,229."), a bar per check-in (no line between checks), comparison count, links to GeckoTerminal and Solscan.
- ANSWER: countdown and what will be published; after 15 Dec, the result.
- HOW IT WORKS: the method in 5 plain steps.

## Design rules
- Desktop: container 1120 px, top menu, NO bottom tab bar (phone only), generous spacing (96-128 px between sections), 3-column cards.
- Phone: everything stacks, bottom tab bar allowed.
- Dark background, one gradient (Solana-style purple to teal), one display font plus one body font. Numbers big and clear.
- Plain words only (see docs/design/jargon-audit.md).

## How the build reads this brief (Atlas notes, 10 Dec 2026)
- **"Get notified":** the site has no accounts, alerts or backend (`docs/PRODUCT.md`, "Not building"). The Answer page offers "Add to calendar" (a calendar file for 15 Dec 01:15 UTC) instead. If you want email alerts, that is a new decision.
- **Start vs latest in dollars:** the coin page sentence and the tracker cards show the start dollars and the latest dollars side by side, as the brief asks. They are raw readings: no difference, percentage, arrow, colour or "lost / gained" word is computed or shown.
- **Gradient key words** in the headline follow this brief, which overrides the older no-gradient-text rule.
- **Body font:** the system sans stack (no second web font download). Display font: Sora.
- **Attribution:** "Powered by CoinGecko" and the CoinGecko API logo are in the footer of every page.
