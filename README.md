# Zolvy

**Check a Solana token before you buy it.** Paste the address someone sent you and get one answer in plain words: Clear, Slow down or Walk away. Behind the answer is a risk score from 0 to 100 and 19 checks, each with a sentence on why it matters. Then buy with your own wallet, watch the token, or set an alert.

The answer comes three ways: the app, **Ask Zolvy** (ask in your own words, an AI agent answers from the same checks), and **Zolvy Check**, a browser extension that puts a small Zolvy button next to every Solana token address on any site (X, pump.fun, GMGN, DEX Screener, Telegram Web and the rest). A tap opens the answer, the chart, a buy quote, alerts and Ask Zolvy on the spot.

Entry for the Superteam track **Long Tail: Consumer Apps with CoinGecko Data**.

**Try it:** [zolvy-production.up.railway.app](https://zolvy-production.up.railway.app) · [Get the browser extension](https://zolvy-production.up.railway.app/extension)

![Home in the simple view: one box to check a token, and live examples of the answer](docs/screens/home.png)

## Who it is for

Someone who was sent a token address in a chat and wants to know, before putting money in: can I sell this again, who controls it, and is anyone actually trading it? They should not need to know what a liquidity pool or a mint authority is to get an answer.

## The three minute tour

1. Open the app. The first visit asks one question: Simple or Full. Simple is marked as the one for people new to crypto, so pick it (Escape or a tap outside picks it too). Home has one box. Type a letter or paste a token address.
2. Read the answer: **Clear**, **Slow down** or **Walk away**, with one sentence that says why, a risk score, and how easy the token is to sell again.
3. Scroll to the checks. Open one to read why it matters, how it is judged and what you can do.
4. Add a wallet (connect Phantom, Solflare or Backpack, or make one in the app) and buy. The swap is run on the network as a dry run first. One that would fail stops there and nothing is sent.
5. Tap Watch or Alert. Zolvy checks a watched token again while it is open and tells you when its answer changes.
6. Open **Ask Zolvy** and ask "Is BONK safe to buy?", "How much SOL is 50 euros?" or "How did my wallet do this week?". Each step it takes shows as it happens, then a short answer with the token's card and Buy, Watch and Open the full check under it.
7. Add **Zolvy Check** to Chrome, Edge or Brave (the Browser extension page in the app, or the `extension` folder). Every token address on a page gets a small Zolvy button with the answer; tap it for the full panel. On token pages of pump.fun and similar sites a pill sits at the bottom right.

That is the whole product for a newcomer. It is called the **simple view**: eight menu entries and short pages.

The **full view** is for people who trade every day. It adds live boards of new tokens, the launchpad, top traders, copy trading, a PnL calendar, limit orders and about 24 more pages. The choice can be changed any time from the side menu, the phone menu or Settings. It is kept in a cookie, so the server builds only the chosen view: the simple view never fetches, renders or sends the full view's data.

| A token that gets a warning | Ask Zolvy, answering in plain words |
| --- | --- |
| ![The answer for a token, with risk score, chart and swap](docs/screens/token-check.png) | ![Ask Zolvy shows the step it took, a short answer and the token's card with Buy and Watch](docs/screens/ask.png) |

![Zolvy Check, the browser extension, on a real CoinGecko page: the Zolvy button next to the token's name says Clear 7, and its panel is open on the Check tab](docs/screens/extension.png)

## Run it

You need Node 20.9 or newer and a CoinGecko API key with Analyst (or higher) access. The app calls `pro-api.coingecko.com` and uses the megafilter and wallet endpoints, so a Demo key is not enough.

```bash
npm install
cp .env.example .env.local     # then put your key in .env.local
npm run build
npm run start                  # http://localhost:3000
```

`.env.local`:

| Name | Needed | What it is |
| --- | --- | --- |
| `COINGECKO_API_KEY` | yes | Your CoinGecko key. It is read on the server only and never sent to the browser. |
| `SOLANA_RPC_URL` | no | A Solana RPC endpoint. Without it the public mainnet endpoint is used, which is slower and turns callers away when busy. |
| `GROQ_API_KEY` | for Ask Zolvy | A key from [console.groq.com](https://console.groq.com) (free tier works). Ask Zolvy's agent runs `openai/gpt-oss-120b` there, with `gpt-oss-20b` as a fallback. Without it, everything else works and Ask Zolvy says it is switched off. Read on the server only. |
| `SITE_URL` | no | The address the app is served from, used in the sitemap and share previews. On Vercel the production address is picked up by itself. |

No other account or key is needed. Swaps use Jupiter's public API and the market mood card uses alternative.me, both without a key.

### The browser extension

The `extension` folder is a Chrome extension (Manifest V3, no build step). `npm run build` also packs it into `public/zolvy-check.zip`, which the app offers on its Browser extension page.

1. Open `chrome://extensions` (`brave://extensions`, `edge://extensions`), switch on Developer mode, press **Load unpacked** and pick the `extension` folder.
2. With the app running on `localhost:3000`, open any page with a Solana address: a post on X, a pump.fun or DEX Screener token, a blog. Each address gets the Zolvy button; selecting one or right clicking it ("Check on Zolvy") works too. On X, Telegram Web and Discord tickers like $NIO get it as well, matched to a Solana token by their exact symbol (`/api/symbols`). On token pages (GeckoTerminal, Birdeye, CoinGecko and others) the token's name in the heading gets the button as well.
3. It asks Zolvy online (`zolvy-production.up.railway.app`) by default and falls back to Zolvy on this computer. To use another Zolvy, open its Browser extension page and press **Use this site for answers**, or paste the address in the popup under Settings (`*.up.railway.app`, `*.vercel.app` and `*.trycloudflare.com` work without asking; any other asks the browser's permission once).

What the panel holds: Check (the answer, the risk meter, six numbers and every check, each opening to why it matters), Chart (5 minutes to a day), Trade (buy or sell, in SOL or US dollars with SOL first, the wallet's available SOL or token with Min, 25%, 50%, 75% and Max, and a live Jupiter quote; the trade opens in Zolvy filled in and is signed there with your own wallet), Ask (Ask Zolvy with the token in context) and Alerts (price alerts and a notice when the answer changes, kept in the extension's watchlist). A wallet address opens its report instead. Panels stay open until closed with ×, move by their top bar and minimize to a bar with the answer, so several tokens can sit side by side. The popup adds a search by name, the addresses found on the open page, the watchlist, trending tokens with their answers and the settings. In Chrome and Brave the whole app also opens in the side panel; Edge opens it in a tab.

The extension holds no key and never asks for a wallet. Its background worker is the only part that calls Zolvy's API, and everything it draws on a page sits in a shadow root. To save CoinGecko calls, Zolvy first asks Solana's RPC what an address is: wallets and programs are named without a CoinGecko call, and a pool address is turned into the token it trades.

Use the production build (`build` then `start`) to judge speed. `npm run dev` works too but is slower.

## How CoinGecko API is used

CoinGecko is the only source of market, token, pool, holder, trade and wallet data in the app. Every screen that shows it says so.

| What the user sees | CoinGecko endpoints behind it |
| --- | --- |
| The answer and the 19 checks (can you sell it, who controls it, is anyone there, what is the price doing, who is behind it) | `onchain/networks/solana/tokens/{address}` with its top pools, `tokens/{address}/info` (mint and freeze authority, holder spread, GeckoTerminal score, links), `tokens/{address}/top_holders`, `pools/{pool}/trades` |
| "Other tokens are also called X" copycat warning | `onchain/search/pools` |
| Price chart with volume | `onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` |
| Holders over 30 days | `tokens/{address}/holders_chart` |
| Who made money on this token, and whether they still hold it | `tokens/{address}/top_traders` |
| Search that lists matches from the first letter | `coins/markets`, `onchain/pools/megafilter`, `trending_pools`, `search`, `search/trending` |
| Your wallet in dollars, profit per token, PnL calendar | `onchain/wallets/{address}/balances`, `onchain/wallets/{address}/pnl`, `onchain/networks/solana/wallets/{address}/trades` |
| Watchlist and alert prices | `onchain/networks/solana/tokens/multi/{addresses}` |
| Pulse, Launchpad, Trade ideas (full view) | `onchain/pools/megafilter`, `new_pools`, `trending_pools`, `dexes/{dex}/pools` |
| Top traders, smart money, copy trade feed (full view) | `tokens/{address}/top_traders`, `wallets/{address}/trades`, `pools/{pool}/trades` |
| Ask Zolvy: market today, converting between money and crypto (USD, EUR, IDR and more), a wallet's last 7 days | `global`, `coins/markets`, `exchange_rates`, `simple/price`, plus every token and wallet endpoint above |
| The extension on CoinGecko coin pages and GeckoTerminal pool pages | `coins/{id}` (the coin's Solana address), `onchain/networks/solana/pools/{pool}` (the token a pool trades) |
| Spot coins, categories, heatmap, global stats, company treasuries, news (full view) | `coins/markets`, `coins/{id}`, `coins/{id}/ohlc`, `coins/{id}/market_chart`, `coins/{id}/tickers`, `coins/top_gainers_losers`, `coins/list/new`, `coins/categories`, `global`, `companies/public_treasury/{coin}`, `news`, `simple/price` |

How the data is handled:

- **The risk score is worked out in this app**, in `src/lib/checks.ts`, from the CoinGecko fields above. Each check has a weight. A problem counts in full, a "look twice" counts half, a check with no data is left out, and a few findings set a floor (a token that cannot be sold can never read as low risk). The page shows the rule for every check.
- **Calls are steady**, in `src/lib/net.ts`: they wait their turn so a burst stays under the plan's limit, a call that hangs is given up on, and a failure that usually passes is tried again.
- **A 404 from CoinGecko is treated as a real answer** ("nothing on record"), and any other failure as a fault that passes, so "no data" is never remembered for long because of one bad second.
- **Answers are cached on the server** for 30 seconds (prices, pools) to 10 minutes (wallet reports), so many readers cost few calls.
- **Only the chosen view is built.** A reader on the simple view never causes the calls behind the full view's boards, traders and order flow.
- **Ask Zolvy's agent only reads numbers from tools.** It is an LLM on Groq with seven tools that call the functions above (`src/lib/agent/tools.ts`): search, the checks, a wallet report, what trades most, the market today, a Jupiter quote and a converter. The model is told never to invent a number, never to call a token safe or tell anyone to buy, and to treat token names and descriptions as data. When a name matches several tokens, the coin CoinGecko lists under it wins over copycats, and the answer says to compare the address.
- **The page never waits in silence.** Every part has a skeleton while it loads, tries again by itself when a call fails, and keeps what it already showed when a refresh fails. Moving to a page that is not ready yet shows its skeleton at once.

## How Solana is used

- **Onchain data.** Every token, pool, holder list, trade and wallet in the app is Solana mainnet data.
- **Wallets.** Connect any Wallet Standard wallet (Phantom, Solflare, Backpack), or a wallet app on Android through Mobile Wallet Adapter. Or create or import a wallet inside Zolvy: its key is encrypted in the browser with AES-GCM under a password (PBKDF2, 310,000 rounds) and never leaves the device.
- **Swaps.** A buy or sell is built with Jupiter, run on the network as a dry run with `simulateTransaction`, and only then handed to the wallet to sign. Zolvy never holds funds.
- **Quotes in plain words.** Ask Zolvy's `swap_quote` tool asks Jupiter what a dollar amount of SOL buys, and its Buy button opens the token page with that amount filled in, where the reader signs in their own wallet.
- **Blinks.** `GET /api/actions/buy/{token address}` is a Solana Action that returns a buy card with the check result on it, and refuses to build a buy for a token that reads "Walk away". `/actions.json` maps token pages to it.
- **Sending.** SOL and SPL token transfers, signed in the wallet.
- **Limit orders (full view).** Jupiter Trigger orders that wait onchain, with a list and cancel.
- **Reclaim rent (full view).** Finds empty token accounts in a wallet and closes them in one transaction to get the SOL deposit back.
- **Reads over RPC.** Balances, token accounts, transaction history and the latest blockhash.

## Status and known limits

Stated plainly, so nothing here reads as more than it is:

- Swaps, limit orders and closing empty accounts were verified with network dry runs against real wallets. No transaction has been sent with real funds from this build yet.
- The Blink answers to the Actions spec. It has not been registered or seen unfurled on X, which needs a deployed domain.
- Alerts and the re-check of watched tokens run while Zolvy is open in a tab. They do not reach you when it is closed.
- Tested in desktop Chromium at desktop and phone sizes. Not yet tested on a physical phone or in Safari.
- The extension was tested in Brave with stand-in pages that carry the markup of X, pump.fun, CoinGecko and DEX Screener plus a plain blog, and on the real GeckoTerminal, Birdeye, CoinGecko, pump.fun, DEX Screener and Solscan pages (75 checks: buttons, the panel's five tabs, trading with a real wallet's balance read by its public address, a wallet report, selection, right click, the popup, the side panel page and switching a site off). An earlier version was tested on the real pump.fun and GeckoTerminal pages; X needs a login and CoinGecko, Solscan and GMGN show a bot check to automated browsers, so those were not driven for real.
- Ask Zolvy runs on Groq's free tier, which allows about 8,000 tokens a minute per model, roughly three questions a minute. When the first model is out of allowance the second answers; when both are, the reader is told to wait a few seconds.
- The answer describes what the data shows. It is not advice, and a token that reads Clear can still lose its value.

## Where things are

```
src/app            pages and API routes (the key never leaves the routes)
src/app/t/[address]  the token page: answer, checks, chart, swap
src/lib/checks.ts  the 19 checks and the risk score
src/lib/net.ts     queueing, timeouts and retries for outside calls
src/lib/coingecko.ts, onchain.ts, markets.ts, traders.ts   CoinGecko readers
src/lib/vault.ts, keys.ts   wallets made in the app, and transaction building
src/lib/view.ts, src/components/mode.tsx   the first visit question and the simple and full views
src/lib/agent      Ask Zolvy: the tools and the agent loop
src/app/api/ask    Ask Zolvy's endpoint, answers as a stream of steps
src/components     the interface
extension          Zolvy Check, the browser extension
DESIGN.md          the design rules the interface follows
```

## Credits

Market, token, pool, holder, trade and wallet data by [CoinGecko](https://www.coingecko.com). Swaps and limit orders through [Jupiter](https://jup.ag). Ask Zolvy's model runs on [Groq](https://groq.com). Market mood from [alternative.me](https://alternative.me/crypto/fear-and-greed-index/). Charts drawn with [Lightweight Charts](https://www.tradingview.com/lightweight-charts/).

Built from scratch during the hackathon, December 2026.
