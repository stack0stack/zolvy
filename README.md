<div align="center">

<img src="src/app/icon.svg" width="72" height="72" alt="Zolvy">

# Zolvy

**Check a Solana token before you buy it.**<br>
One answer in plain words, **Clear**, **Slow down** or **Walk away**, worked out from CoinGecko data.

[![Open the app](https://img.shields.io/badge/Open_the_app-zolvy--production.up.railway.app-4F62FF?style=for-the-badge&logo=solana&logoColor=white)](https://zolvy-production.up.railway.app)
[![Get Zolvy Check](https://img.shields.io/badge/Zolvy_Check-browser_extension-2B3FE0?style=for-the-badge&logo=googlechrome&logoColor=white)](https://zolvy-production.up.railway.app/extension)
[![Download the extension](https://img.shields.io/badge/Download-zolvy--check.zip-0B7A4B?style=for-the-badge&logo=googlechrome&logoColor=white)](https://zolvy-production.up.railway.app/zolvy-check.zip)
[![Watch the demo video](https://img.shields.io/badge/Demo_video-2%3A50%2C_recorded_live-F0616D?style=for-the-badge&logo=airplayvideo&logoColor=white)](https://stack0stack.github.io/zolvy/demo/)
[![Architecture in diagrams.net](https://img.shields.io/badge/Architecture-open_in_diagrams.net-F08705?style=for-the-badge&logo=diagramsdotnet&logoColor=white)](https://app.diagrams.net/#Uhttps%3A%2F%2Fraw.githubusercontent.com%2Fstack0stack%2Fzolvy%2Fmain%2Fdocs%2Farchitecture.drawio)

[![CodeQL](https://github.com/stack0stack/zolvy/actions/workflows/codeql.yml/badge.svg)](https://github.com/stack0stack/zolvy/actions/workflows/codeql.yml)
[![Security audit](https://github.com/stack0stack/zolvy/actions/workflows/audit.yml/badge.svg)](https://github.com/stack0stack/zolvy/actions/workflows/audit.yml)
[![Secret scan](https://github.com/stack0stack/zolvy/actions/workflows/secrets.yml/badge.svg)](https://github.com/stack0stack/zolvy/actions/workflows/secrets.yml)
[![Virus scan](https://github.com/stack0stack/zolvy/actions/workflows/virus-scan.yml/badge.svg)](https://github.com/stack0stack/zolvy/actions/workflows/virus-scan.yml)
[![Data: CoinGecko API](https://img.shields.io/badge/Data-CoinGecko_API-8DC63F?logo=coingecko&logoColor=white)](https://www.coingecko.com/en/api)
[![Built on Solana](https://img.shields.io/badge/Built_on-Solana-9945FF?logo=solana&logoColor=white)](https://solana.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-5A5F7A)](LICENSE)

Entry for the Superteam track **Long Tail: Consumer Apps with CoinGecko Data**.

</div>

Paste the address someone sent you and get one answer in plain words. Behind it is a risk score from 0 to 100 and up to 19 checks, each with a sentence on why it matters. Then buy with your own wallet, watch the token, or set an alert.

The answer comes three ways: the **app**, **Ask Zolvy** (ask in your own words; an AI agent answers from the same checks), and **Zolvy Check**, a browser extension that puts a small Zolvy button next to every Solana token address and ticker on any site (X, pump.fun, GMGN, DEX Screener, Telegram Web and the rest). A tap opens the answer, the reasons, a quote, alerts and Ask Zolvy on the spot.

## Demo video (2:50)

[![The demo: on GeckoTerminal the Zolvy button next to PREDICT says Walk away, risk 40, and a click opens the panel with the reason and every check](docs/demo/preview.gif)](https://stack0stack.github.io/zolvy/demo/)

**[Watch the full 2:50 demo](https://stack0stack.github.io/zolvy/demo/)** (it plays on GitHub Pages; the [MP4 itself](docs/demo/zolvy-demo.mp4) is in this repo). Everything in it is the working product: the live app at [zolvy-production.up.railway.app](https://zolvy-production.up.railway.app), the real Zolvy Check extension on real GeckoTerminal and CoinGecko pages, and live CoinGecko data. Only the first five seconds and the last ten are title cards. The cursor and its click rings are drawn over the recording so each step is easy to follow; every click is a real click.

| Time | What happens |
| --- | --- |
| 0:05 | GeckoTerminal's trending page, and a token that was a top gainer that day |
| 0:18 | Zolvy Check on that token's page: **Walk away**, risk 40. The panel says why (the 10 biggest wallets hold most of it) and lists every check. The creator's wallet opens in a second panel |
| 0:57 | On CoinGecko, dogwifhat says **Clear**, and the chart shows its whole price history |
| 1:10 | The app in the simple view: paste an address, the answer, the checks, the chart and the CoinGecko credit |
| 1:36 | The same app on a phone: matches from the first letter, then Learn the words |
| 1:55 | Ask Zolvy: "Is WIF safe to buy?" |
| 2:09 | Buying in SOL or US dollars, then connecting your own wallet |
| 2:28 | Watching a token, and the watchlist |

The narration is a synthesized voice. Music: "Futuristic View" by SergePavkinMusic, [Pixabay Content License](https://pixabay.com/music/corporate-futuristic-view-198436/).

![Home in the simple view: one box to check a token, what Clear, Slow down and Walk away mean, and the tokens trading most today with their answers](docs/screens/home.png)

## See it

| A token that gets a warning | Ask Zolvy, in plain words |
| --- | --- |
| ![The token page for LDR: the answer Walk away, a risk score of 35 of 100, only $26.41K in its pools, the reason in plain words and the box to buy or sell](docs/screens/token-check.png) | ![Ask Zolvy answers whether BONK is safe to buy: the step it took, a short answer that says Clear and names the points worth a second look, and the token's card with Buy and Watch](docs/screens/ask.png) |
| **Zolvy Check on a real GeckoTerminal page (by CoinGecko)** | **The extension's own page** |
| ![On the GeckoTerminal page of dogwifhat (WIF), the Zolvy Check panel open on the Check tab: Clear, no problems found, 2 points worth a second look, risk 7 of 100](docs/screens/extension.png) | ![The Browser extension page: Download Zolvy Check, version 0.4.3, with GIFs of the button and its panel](docs/screens/extension-page.png) |

| A button next to every address and ticker | Buy or sell with your own wallet | On a phone |
| --- | --- | --- |
| ![On a demo feed, Zolvy buttons next to a contract address and the tickers BONK, WIF and JUP fill in with their answers, then panels open](public/extension/post.gif) | ![The Trade tab: 0.25 SOL gets a live quote, the amount switches to dollars, then selling $10 worth shows the SOL you would get](public/extension/trade.gif) | <img src="docs/screens/phone.png" width="260" alt="Zolvy on a phone in the simple view: the box to check a token and the bottom tabs"> |

More GIFs of the extension are on its page in the app: [zolvy-production.up.railway.app/extension](https://zolvy-production.up.railway.app/extension).

## Who it is for

Someone who was sent a token address in a chat and wants to know, before putting money in: can I sell this again, who controls it, and is anyone actually trading it? They should not need to know what a liquidity pool or a mint authority is to get an answer.

## The track's five suggested ideas, all built

The Consumer Apps track suggests five ideas. Zolvy builds all five, and they share the same checks, prices and wallet.

| Suggested idea | Where it is in Zolvy | What a person gets |
| --- | --- | --- |
| Pre-swap token check | **Check a token** (`/scan` and the token page `/t/<address>`), the **Zolvy Check** browser extension, and **Ask Zolvy** (`/ask`) | One answer, **Clear**, **Slow down** or **Walk away**, with a risk score and up to 19 checks. It is on the token page next to the Buy box, at the top of the quick buy sheet, next to every token address and ticker on other sites, and on the token card in Ask's answer. |
| Pay with any token | **Get paid** (`/pay`), the checkout page (`/pay/c`), a **Blink** of the same link, and a **pay button** for any website (`/widgets`) | A price in your own money (20 currencies). The customer pays with any Solana token they hold, it is swapped with Jupiter on the way, and you receive exactly the price in USDC. The page turns to **Paid** when it lands. |
| Weekly wallet digest | **Your week** (`/digest`) and the Your week card on Home | A wallet's last seven days in plain sentences, in your own money: what it is worth against a week ago, which token moved it, the week's trades and open profit. Copy it, share it, or add a Monday reminder to your calendar. |
| Crypto tax tool for Solana and beyond | **Tax report** (`/tax`, in the full view and linked from Your week) | Every swap of a wallet priced at the moment it happened and turned into your money at that day's rate, gains by first in, first out or average cost, and two CSV files. It reads Solana wallets only; other chains are not covered yet. |
| Tokenized stocks and RWA app | **Stocks and RWA** (`/stocks`, in the full view) | Gold and silver tokens against the metal's spot price, tokenized shares against other issuers' tokens of the same share, and stablecoins against the money they track, each with how easily it can be sold again on Solana. |

## For everyday money

Checking a token is the start. Zolvy also helps people pay, save and understand their money, every day.

- **Get paid in any token** (`/pay`). A shop or a person sets a price in their own money: EUR, GBP, CAD, AUD, MYR, NGN, PHP, IDR and 12 more. The customer scans the QR code and pays with whatever Solana token they hold. Zolvy quotes the live rate from CoinGecko, checks that the token has enough pool money to swap (a token with under $5,000 in its pools, or a price impact over 5%, is refused before anything is signed), and swaps it on the way with Jupiter so the shop receives exactly the price in USDC. The shop's page watches Solana and turns to **Paid** when the money lands. Nothing is stored on a server: the link holds the request, and the payment is found by a four digit tag in the USDC amount below one cent.
- **Split the bill and tip jars.** One price split between up to 10 people, each with their own link and their own "Paid" check, or a link where the customer types the amount (tips, donations), with quick picks near 1, 2, 5 and 10 dollars in the shop's money.
- **A QR poster for the counter**, a **Solana Pay code** for wallet apps (Phantom, Solflare), a **Blink** that shows the price and pay buttons right inside an X post, and a **pay button** for any website.
- **Your money everywhere.** Pick your money once in Settings: the wallet on Home, your week, the tax report, the savings plan, the converter and every token page show amounts in it ("About Rp 3.703" under JUP's price), at CoinGecko's live rate. Price alerts are set in it too ("tell me when JUP rises to Rp 4.000"), and each check turns the live price into that money at the current rate.
- **Home that knows your week.** With a wallet connected, Home shows the wallet in your money, a **Your week** card (the 7 day change and what happened, marked "New this week" until read) and a **savings goal** ("Goal: a new phone, Rp 79.825 of Rp 5.000.000, 1.6% there"). Once a week a notice says the weekly digest is ready.
- **Send money home** (`/remit`). What your family receives in their own money when you send it as USDC on Solana, at live rates for both moneys, with the network fee in yours, and one USDC in 20 currencies with its 24 hour move.
- **Your week** (`/digest`). A wallet's last seven days in plain sentences: what it is worth against the same tokens a week ago, which token lifted it and which dragged, what was traded and what that made, open profit, and holdings that would be hard to sell. Copy it, share it, or add a weekly reminder to your own calendar.
- **Tax report** (`/tax`). Every swap priced at the moment it happened and turned into your money at that day's rate. Gains and losses for the year by first in, first out or average cost, sales with no earlier buy flagged, and two CSV downloads for an accountant or a tax tool.
- **Price against the real thing** (`/stocks`). Gold and silver tokens against the metal's spot price, xStocks against other issuers' tokens of the same share, and stablecoins against the money they track, each with how easily it can be sold again on Solana.
- **Savings plan** (`/save`). What a fixed amount put into SOL, BTC, gold or another coin every week or month would be worth today, in your own money, against putting it all in on day one.
- **Token permissions** (`/permissions`). Apps a wallet once allowed to move its tokens, and one button that takes every permission back.
- **Widgets** (`/widgets`). A live token card with Zolvy's answer, for any website, in one line of code.

## The three minute tour

1. Open the app. The first visit asks one question: Simple or Full. Simple is marked as the one for people new to crypto, so pick it (Escape or a tap outside picks it too). Home has one box. Type a letter or paste a token address.
2. Read the answer: **Clear**, **Slow down** or **Walk away**, with one sentence that says why, a risk score, and how easy the token is to sell again.
3. Scroll to the checks. Open one to read why it matters, how it is judged and what you can do.
4. Add a wallet (connect Phantom, Solflare or Backpack, or make one in the app) and buy. Amounts are in SOL or dollars, with Min and Max from your balance. The swap is run on the network as a dry run first. One that would fail stops there and nothing is sent. Once it lands, a receipt opens with what you paid and what you got, read from the confirmed transaction, the network fee and a Solscan link.
5. Tap Watch or Alert. Zolvy checks a watched token again while it is open and tells you when its answer changes.
6. Open **Ask Zolvy** and ask "Is BONK safe to buy?", "How much SOL is 50 euros?" or "How did my wallet do this week?". Each step it takes shows as it happens, then a short answer with the token's card and Buy, Watch and Open the full check under it.
7. Tap **Get the extension** at the top, download **Zolvy Check** and add it to Chrome, Edge or Brave. Every token address and ticker on a page gets a small Zolvy button with the answer; tap it for the full panel.

That is the whole product for a newcomer. It is called the **simple view**: twelve menu entries and short pages, including Get paid, Your week and Send money home.

The **full view** is for people who trade every day. It adds live boards of new tokens, the launchpad, top traders, copy trading, a PnL calendar, a tax report, limit orders and about 27 more pages. The choice can be changed any time from the side menu, the phone menu or Settings. It is kept in a cookie, so the server builds only the chosen view: the simple view never fetches, renders or sends the full view's data.

## The full view

Switch **Simple** to **Full** at the bottom of the side menu (or in the phone menu, or Settings) and the menu grows from 12 pages to 39, in five groups. The token page gains order flow, top traders, the latest trades, holders, who made money and limit orders. Every screenshot below is the live app; tap one to see it full size.

| **Spot coins** | **Memecoins** | **Stocks and RWA** |
| --- | --- | --- |
| [![Spot coins: the top coins with price, 1 hour, 24 hour and 7 day moves, market cap, volume and a 7 day line](docs/screens/full/markets.jpg)](docs/screens/full/markets.jpg) | [![Memecoins: Solana memes, pump.fun and AI memes, with your favorites on top](docs/screens/full/memes.jpg)](docs/screens/full/memes.jpg) | [![Stocks and real world assets: gold tokens against the metal's price, and tokenized shares such as NVDAX against other issuers, with how easily each sells again on Solana](docs/screens/full/stocks.jpg)](docs/screens/full/stocks.jpg) |
| **Heatmap** | **Global stats** | **Company treasuries** |
| [![Heatmap: coins as tiles sized by market cap and coloured by their move today](docs/screens/full/heatmap.jpg)](docs/screens/full/heatmap.jpg) | [![Global stats: total market cap, 24 hour change and volume, market mood and each coin's share](docs/screens/full/global.jpg)](docs/screens/full/global.jpg) | [![Company treasuries: listed companies holding BTC, ETH and SOL, with what they paid and what it is worth](docs/screens/full/treasuries.jpg)](docs/screens/full/treasuries.jpg) |
| **Trade ideas** | **Whale trades** | **Top traders** |
| [![Trade ideas: live tokens that pass a rule you can read, such as more buyers than sellers](docs/screens/full/ideas.jpg)](docs/screens/full/ideas.jpg) | [![Whale trades: the biggest single buys and sells on Solana, with Follow and Copy](docs/screens/full/whales.jpg)](docs/screens/full/whales.jpg) | [![Top traders: memecoin wallets ranked by profit, with the ones worth copying](docs/screens/full/traders.jpg)](docs/screens/full/traders.jpg) |
| **Smart money** | **Copy trade** | **Risk radar** |
| [![Smart money: what the top wallets bought in the last 24 hours, hour by hour](docs/screens/full/smart.jpg)](docs/screens/full/smart.jpg) | [![Copy trade: follow up to 10 wallets and copy a trade, checked first](docs/screens/full/copy.jpg)](docs/screens/full/copy.jpg) | [![Risk radar: every watched token checked again, the ones with problems first](docs/screens/full/radar.jpg)](docs/screens/full/radar.jpg) |
| **Wallet X-ray** | **Monitor** | **Compare** |
| [![Wallet X-ray: look inside any wallet, or open one of today's top wallets](docs/screens/full/xray.jpg)](docs/screens/full/xray.jpg) | [![Monitor: trending pools, your watchlist and the traders you follow on one screen](docs/screens/full/monitor.jpg)](docs/screens/full/monitor.jpg) | [![Compare: two tokens or coins side by side on the numbers that matter before you buy](docs/screens/full/compare.jpg)](docs/screens/full/compare.jpg) |

Every page, and which ones the simple view keeps:

| Group | Page | What it shows | Simple view |
| --- | --- | --- | --- |
| Markets | Home | Your wallet and the market at a glance | Yes |
|  | Spot coins | Top 100, hot, gainers, losers, new listings | Full only |
|  | Memecoins | Solana memes, pump.fun and AI memes | Full only |
|  | Stocks and RWA | Tokenized shares, treasuries and gold | Full only |
|  | Categories | The market sorted into themes | Full only |
|  | Heatmap | What is up and down, as coloured tiles | Full only |
|  | Global stats | Total market cap, dominance and mood | Full only |
|  | Company treasuries | Listed companies holding BTC, ETH and SOL | Full only |
| Live | Pulse | New pairs and trending pools as they move | Full only |
|  | Launchpad | Pump.fun tokens by bonding curve progress | Full only |
|  | Trade ideas | Tokens that pass a rule you can read | Full only |
|  | Whale trades | The biggest single buys and sells | Full only |
| Tools | Check a token | A risk score and every check in plain words | Yes |
|  | Ask Zolvy | Questions in your own words, answered from the checks | Yes |
|  | Compare | Two tokens side by side | Full only |
|  | Converter | Any token to dollars and SOL | Full only |
|  | Savings plan | What a little every week would have done | Full only |
|  | Wallet X-ray | Look inside any wallet | Full only |
|  | Trader vs trader | Two wallets side by side | Full only |
|  | Risk radar | Your watchlist, checked again | Full only |
| Follow | Top traders | Top memecoin wallets, known names, worth copying | Full only |
|  | Smart money | What the top wallets bought in 24 hours | Full only |
|  | Copy trade | Follow up to 10 wallets and copy a trade | Full only |
|  | Monitor | Everything you track on one screen | Full only |
|  | Watchlist | Tokens you are watching | Yes |
|  | Alerts | Told when a price or pool level is reached | Yes |
|  | News | The latest crypto headlines | Full only |
| You | Wallet | Connect, create, import, send, receive | Yes |
|  | Get paid | Price in your money, paid in any token, received as USDC | Yes |
|  | Send money home | What they receive abroad, sent as USDC on Solana | Yes |
|  | Your week (Weekly digest) | Your wallet's week in plain words | Yes |
|  | PnL calendar | Realised profit day by day, all wallets | Full only |
|  | Tax report | Every swap priced in your money, with a CSV | Full only |
|  | Token permissions | Apps that can still move your tokens | Full only |
|  | Settings | Lock time, buy amount, backup | Yes |
|  | Browser extension | The answer next to every token address, on any site | Yes |
|  | Widgets | A token card or pay button for your website | Full only |
|  | Solana apps | Well known apps and their addresses | Full only |
|  | Learn the words | Every term in one sentence | Yes |

## Architecture

The diagram is an editable diagrams.net file, [`docs/architecture.drawio`](docs/architecture.drawio). Click it, or **[open it in diagrams.net](https://app.diagrams.net/#Uhttps%3A%2F%2Fraw.githubusercontent.com%2Fstack0stack%2Fzolvy%2Fmain%2Fdocs%2Farchitecture.drawio)**, to move any box or arrow. A Mermaid version that GitHub draws, with zoom and drag, is under it.

[![The same architecture drawn in diagrams.net: the browser with the app, the wallet and the extension; Zolvy's server with the API routes, the checks engine, the Ask Zolvy agent and the steady fetch layer; and CoinGecko, Solana RPC, Jupiter, Groq and alternative.me](docs/screens/architecture.png)](https://app.diagrams.net/#Uhttps%3A%2F%2Fraw.githubusercontent.com%2Fstack0stack%2Fzolvy%2Fmain%2Fdocs%2Farchitecture.drawio)

<details>
<summary>The same diagram in Mermaid, drawn by GitHub (zoom and drag it)</summary>

```mermaid
flowchart LR
  subgraph Browser["Reader's browser"]
    Web["Zolvy web app<br/>Next.js 16 and React"]
    Wallet["Wallet<br/>Phantom, Solflare, Backpack<br/>or one made in Zolvy"]
    subgraph Ext["Zolvy Check, Manifest V3"]
      Page["Page script<br/>buttons, pill, panels<br/>isolated world, shadow DOM"]
      Popup["Popup and side panel"]
      Worker["Background worker<br/>the only part that calls Zolvy<br/>no key, never signs"]
    end
  end
  subgraph Server["Zolvy server, Next.js on Railway"]
    API["API routes<br/>checks, token, symbols, quote,<br/>swap, simulate, send, ask"]
    Checks["Checks engine<br/>19 checks, risk 0 to 100<br/>Clear, Slow down, Walk away"]
    Agent["Ask Zolvy agent<br/>7 tools, numbers only from tools"]
    Net["Steady fetch and cache<br/>rate limits, retries, 30 s to 10 min"]
    Keys[("Keys in server env only")]
  end
  CG["CoinGecko API<br/>pools, token info, holders,<br/>trades, OHLCV, wallet PnL"]
  RPC["Solana RPC<br/>accounts, dry runs, sending"]
  JUP["Jupiter<br/>quotes and swaps"]
  GROQ["Groq<br/>gpt-oss-120b"]
  Page --> Worker
  Popup --> Worker
  Worker -->|"HTTPS, addresses only"| API
  Web --> API
  Web <-->|"asks to sign"| Wallet
  Wallet -.->|"signed transactions"| RPC
  API --> Checks
  API --> Agent
  Agent --> Checks
  Agent --> GROQ
  Checks --> Net
  Agent --> Net
  Net --> CG
  Net --> RPC
  Net --> JUP
  Keys -.- Net
```

</details>

- **One source of truth for the answer.** The app, Ask Zolvy, the extension and the Solana Action all call the same checks engine (`src/lib/checks.ts`), so a token gets the same answer everywhere.
- **Keys never leave the server.** CoinGecko, Groq and RPC keys are server environment variables. The browser and the extension only ever call Zolvy's own API.
- **The wallet signs, Zolvy never does.** Swaps are built with Jupiter and dry run on Solana before the wallet is asked; the extension hands trades to the app instead of signing.

## Security and audits

| Check | Result | What it covers |
| --- | --- | --- |
| CodeQL | [![CodeQL](https://github.com/stack0stack/zolvy/actions/workflows/codeql.yml/badge.svg)](https://github.com/stack0stack/zolvy/actions/workflows/codeql.yml) | GitHub's code scanner with the extended security queries, over the app and the extension. Findings land on the [Security tab](https://github.com/stack0stack/zolvy/security). |
| Security audit | [![Security audit](https://github.com/stack0stack/zolvy/actions/workflows/audit.yml/badge.svg)](https://github.com/stack0stack/zolvy/actions/workflows/audit.yml) | `npm audit` (0 known vulnerabilities), a full type check, lint, and the [extension audit](scripts/audit-extension.mjs): only six permissions, host access only to Zolvy, no remote code, no code from strings, no keys, no signing. |
| Secret scan | [![Secret scan](https://github.com/stack0stack/zolvy/actions/workflows/secrets.yml/badge.svg)](https://github.com/stack0stack/zolvy/actions/workflows/secrets.yml) | Gitleaks over the whole git history for API keys, tokens and private keys. |
| Virus scan | [![Virus scan](https://github.com/stack0stack/zolvy/actions/workflows/virus-scan.yml/badge.svg)](https://github.com/stack0stack/zolvy/actions/workflows/virus-scan.yml) | ClamAV with fresh signatures over every file, including inside the extension zip people download. |

All four run on every push and every week. Dependabot alerts and GitHub secret scanning with push protection are on too. How keys, wallets, swaps and the extension are protected, and how to report a problem, is in [SECURITY.md](SECURITY.md).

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
| `SITE_URL` | no | The address the app is served from, used in the sitemap and share previews. On Vercel the production address is picked up by itself; on Railway set it to the service's address. |

No other account or key is needed. Swaps use Jupiter's public API and the market mood card uses alternative.me, both without a key.

### The browser extension

The `extension` folder is a Chrome extension (Manifest V3, no build step). `npm run build` also packs it into `public/zolvy-check.zip`, which the app offers on its Browser extension page.

1. Open `chrome://extensions` (`brave://extensions`, `edge://extensions`), switch on Developer mode, press **Load unpacked** and pick the `extension` folder.
2. With the app running on `localhost:3000`, open any page with a Solana address: a post on X, a pump.fun or DEX Screener token, a blog. Each address gets the Zolvy button; selecting one or right clicking it ("Check on Zolvy") works too. On X, Telegram Web and Discord tickers like $NIO get it as well, matched to a Solana token by their exact symbol (`/api/symbols`). On token pages (GeckoTerminal, Birdeye, CoinGecko and others) the token's name in the heading gets the button as well.
3. Nothing to set up: it asks Zolvy online (`zolvy-production.up.railway.app`) from the first second. To use your own Zolvy, switch on **Developer mode** in the popup's Settings and pick This computer or paste an address (`*.up.railway.app`, `*.vercel.app` and `*.trycloudflare.com` work without asking; any other asks the browser's permission once), or press **Use this site for answers** on that Zolvy's Browser extension page. Switching Developer mode off goes back to Zolvy online.

What the panel holds: Check (the answer, the risk meter, six numbers and every check, each opening to why it matters), Chart (All, the token's whole price record from its first day, then 5 minutes to a day), Trade (buy or sell, in SOL or US dollars with SOL first, the wallet's available SOL or token with Min, 25%, 50%, 75% and Max, and a live Jupiter quote; the trade opens in Zolvy filled in and is signed there with your own wallet), Ask (Ask Zolvy with the token in context) and Alerts (price alerts and a notice when the answer changes, kept in the extension's watchlist). A wallet address opens its report instead. Panels stay open until closed with their close button, move by their top bar and minimize to a bar with the answer, so several tokens can sit side by side. The popup adds a search by name, the addresses found on the open page, the watchlist, trending tokens with their answers and the settings. In Chrome and Brave the whole app also opens in the side panel; Edge opens it in a tab.

Version 0.4 follows the reader's money: picking a money in Zolvy (or in the popup's Settings) makes the panel show "About Rp 3.730" under the dollar price and sets price alerts in that money, checked at CoinGecko's rate. With a wallet's public address saved, the popup opens with that wallet's week (worth in your money, the 7 day change, the week's trades and whether any app can still move its tokens), and a notice says once a week that the weekly digest is ready. Selecting an amount on any page ($25, 25 EUR, Rp 50.000, 0.5 SOL) and picking **Convert with Zolvy** on a right click answers in a notice, in your money, in dollars and in SOL. New notices are counted on the toolbar icon until the popup is opened, and the popup links to Get paid, Send money home, Your week, the tax report and the savings plan.

The extension holds no key and never asks for a wallet. Its background worker is the only part that calls Zolvy's API, and everything it draws on a page sits in a shadow root. To save CoinGecko calls, Zolvy first asks Solana's RPC what an address is: wallets and programs are named without a CoinGecko call, and a pool address is turned into the token it trades.

Use the production build (`build` then `start`) to judge speed. `npm run dev` works too but is slower.

## How CoinGecko API is used

CoinGecko is the only source of market, token, pool, holder, trade and wallet data in the app. Every screen that shows it says so.

| What the user sees | CoinGecko endpoints behind it |
| --- | --- |
| The answer and the 19 checks (can you sell it, who controls it, is anyone there, what is the price doing, who is behind it) | `onchain/networks/solana/tokens/{address}` with its top pools, `tokens/{address}/info` (mint and freeze authority, holder spread, GeckoTerminal score, links), `tokens/{address}/top_holders`, `pools/{pool}/trades` |
| "Other tokens are also called X" copycat warning | `onchain/search/pools` |
| Price chart with volume, every candle from the pool's first trade (paged back with `before_timestamp`) | `onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` |
| Whole price record of a token CoinGecko lists as a coin (BONK from December 2022), and older hourly and daily candles of a coin | `coins/{id}/ohlc?days=max`, `coins/{id}/ohlc/range` |
| Holders over the token's whole life | `tokens/{address}/holders_chart?days=max` |
| Who made money on this token, and whether they still hold it | `tokens/{address}/top_traders` |
| Search that lists matches from the first letter | `coins/markets`, `onchain/pools/megafilter`, `trending_pools`, `search`, `search/trending` |
| Your wallet in dollars, profit per token, PnL calendar (the last 30 days) | `onchain/wallets/{address}/balances`, `onchain/wallets/{address}/pnl`, `onchain/networks/solana/wallets/{address}/trades?from=&to=` |
| Watchlist and alert prices (pool money worked out as on the token page) | `onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` |
| Pulse, Launchpad, Trade ideas (full view) | `onchain/pools/megafilter`, `new_pools`, `trending_pools`, `dexes/{dex}/pools` |
| Top traders, smart money, copy trade feed (full view) | `tokens/{address}/top_traders`, `wallets/{address}/trades`, `pools/{pool}/trades` |
| Ask Zolvy: market today, converting between money and crypto (USD, EUR, IDR and more), a wallet's last 7 days | `global`, `coins/markets`, `exchange_rates`, `simple/price`, plus every token and wallet endpoint above |
| Pay with any token: the price in 20 currencies, and whether a token can pay | `simple/price?ids=usd-coin&vs_currencies=eur,gbp,cad,aud,myr,ngn,php,...`, `onchain/networks/solana/tokens/{address}` (price and `total_reserve_in_usd`) |
| Your week: what moved the wallet, what it traded | `onchain/wallets/{address}/balances`, `onchain/wallets/{address}/pnl`, `onchain/networks/solana/wallets/{address}/trades`, `coins/{id}/market_chart?days=8`, `pools/{pool}/ohlcv/day` |
| Tax report: two years of swaps, each priced at its time, in your money | `onchain/networks/solana/wallets/{address}/trades?from=&to=` (30 day windows), `coins/usd-coin/market_chart/range` in USD and the chosen money |
| Price against the real thing | `exchange_rates` (gold XAU, silver XAG, EUR), `coins/markets` for `tokenized-gold`, `tokenized-silver`, `xstocks-ecosystem`, `tokenized-stock`, `bstocks-ecosystem`, `coins/list?include_platform=true`, `onchain/networks/solana/tokens/multi/{addresses}` |
| Savings plan | `coins/{id}/market_chart?days=max&interval=daily` in the reader's money |
| Send money home, your money across the app, tip jar quick amounts | `simple/price?ids=usd-coin,solana&vs_currencies=...&include_24hr_change=true` |
| Token card widget | `onchain/networks/solana/tokens/{address}` |
| The extension on CoinGecko coin pages and GeckoTerminal pool pages | `coins/{id}` (the coin's Solana address), `onchain/networks/solana/pools/{pool}` (the token a pool trades) |
| Spot coins, categories, heatmap, global stats, company treasuries, news (full view) | `coins/markets`, `coins/{id}`, `coins/{id}/ohlc`, `coins/{id}/market_chart`, `coins/{id}/tickers`, `coins/top_gainers_losers`, `coins/list/new`, `coins/categories`, `global`, `companies/public_treasury/{coin}`, `news`, `simple/price` |

How the data is handled:

- **The risk score is worked out in this app**, in `src/lib/checks.ts`, from the CoinGecko fields above. Each check has a weight. A problem counts in full, a "look twice" counts half, a check with no data is left out, and a few findings set a floor (a token that cannot be sold can never read as low risk, and one that fell 90% or more in a day always reads Walk away). On a Clear token, the answer still says how many points are worth a second look. The page shows the rule for every check.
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
- **Receipts that prove it landed.** After any transaction is sent (a swap, a payment, a send, a limit order or its cancel, closing empty accounts, removing permissions), Zolvy asks Solana with `getSignatureStatuses` until it is confirmed, then reads it back with `getTransaction`. The receipt shows what left and what arrived in the wallet, the network fee, any deposit a new account took, the time, and the signature with a Solscan link. One that fails on chain says so, with the reason.
- **Quotes in plain words.** Ask Zolvy's `swap_quote` tool asks Jupiter what a dollar amount of SOL buys, and its Buy button opens the token page with that amount filled in, where the reader signs in their own wallet.
- **Pay with any token.** A Jupiter swap in `ExactOut` mode with `destinationTokenAccount` set to the shop's USDC account, so the shop receives exactly the price however the customer pays; USDC itself is a plain transfer that opens the shop's account if needed. `/api/pay/tx` is a Solana Pay transaction request (a wallet app scans `solana:https://.../api/pay/tx?...` and signs), and the shop's page finds the payment with `getSignaturesForAddress` on its USDC account.
- **Token permissions.** Reads each token account's SPL delegate with `getTokenAccountsByOwner` and removes them with the token program's `Revoke`, built in `src/lib/keys.ts`.
- **Blinks.** `GET /api/actions/pay?...` turns any payment link into a Blink with Pay with SOL, USDC, BONK or any token. `GET /api/actions/buy/{token address}` is a Solana Action that returns a buy card with the check result on it, and refuses to build a buy for a token that reads "Walk away". `/actions.json` maps token pages to it.
- **Sending.** SOL and SPL token transfers, signed in the wallet.
- **Limit orders (full view).** Jupiter Trigger orders that wait onchain, with a list and cancel.
- **Reclaim rent.** Finds empty token accounts in a wallet and closes them in one transaction to get the SOL deposit back.
- **Reads over RPC.** Balances, token accounts, transaction history and the latest blockhash.

## Tested on mainnet

On 14 December 2026 every money path was run with real SOL through the app, from a small test wallet, and each receipt was checked against Solana directly. The first pair ran on a local build of the same code; the rest on the live site.

| What | Transaction |
| --- | --- |
| Buy JUP with 0.03 SOL | [2cqd65...n8AG8S](https://solscan.io/tx/2cqd65xgtGc4jkCWUUTxxYuaAAJeb4YRicVFhjuyhrqnYSrNBHsJHSH8kyWnd5Qj9QZRN6y5cRA2kYw63An8AG8S) |
| Sell all of it | [3y4jWD...Kqnmce](https://solscan.io/tx/3y4jWDmopG3ny3LgWdEqJDLTVb7ddN8EiZS2pAKd3Cz7c2fiwnLmUjWLxBN4NCciEHtfdGxxfSjWFDiqjwKqnmce) |
| Buy on the live site | [WnrMP1...3FBDiQ](https://solscan.io/tx/WnrMP1yP35GNn1V27VfyLhK3zud6VqmvaYYA7MFBD1c5G7j5u43aHdX15c1jdk4vyYfuAJCrJJwyPokVr3FBDiQ) |
| Sell on a phone-sized screen | [4PXzir...2PgJYE](https://solscan.io/tx/4PXzirwDTSLxSS9F1bNWSyf1a5QHtrwZ9QcXHLAsZDkLEyPk99yzKavj1ZPBqGdUbUR8sMniUGR1EtbLH32PgJYE) |
| Send 0.001 SOL to a new wallet | [JRFy57...ZQ5m6h](https://solscan.io/tx/JRFy57wEKGZyBtJDFs3WaZr8x3REVF27EfrTiEfz4RLe27529dSz63RgM9o6botiQc96V1qFqkvY7SBsbZQ5m6h) |
| Close the empty JUP account and get its deposit back | [3RjW1e...21S7Dw](https://solscan.io/tx/3RjW1etTgbC8WjXNGzj4jRjTtxqC4wGgKw8nkyakdRj1ixC3urPyBfVP7JPbx4Av6HoPydjYByxjiHrApN21S7Dw) |
| Get paid: open a USDC account for a shop wallet from the Get paid page | [5V6AhK...W8xBT](https://solscan.io/tx/5V6AhKf25EXjj7zTFXf15TaiNid3g2i4CNfxheaJ59adkH3Fz5cGofRPKMwbi2VNFaTPKcqjVhCMyKEThhW8xBT) |
| Pay a 0.10 EUR payment link with SOL: the shop received exactly 0.112022 USDC and its page turned to Paid by itself | [4oiXKB...hL5nJ4](https://solscan.io/tx/4oiXKBEV1dYT959tQQJfn32rhwfWNaMxHrHwt6AU5tTpQ6z7XQznJ8RboY4v2mEuJkuX3xSMjCd2sZrjE7hL5nJ4) |

The payment was made on the live site in Brave: the shop page made the link, the checkout quoted it at CoinGecko's rate and paid it with SOL through a Jupiter ExactOut swap into the shop's USDC account, the receipt read the amounts back from the confirmed transaction, and the shop's page found the payment on chain by its tag (`2022`, the last four digits of 112022) about ten seconds later. Removing token permissions was run as a mainnet dry run (`simulateTransaction`) and passed; the test wallet had no permission to remove.

The Blink was asked for a $5 buy of a Clear token and built the transaction (not signed), and refused a Walk away token. Limit orders were not placed: the test wallet held less than Jupiter's $5 minimum.

## Status and known limits

Stated plainly, so nothing here reads as more than it is:

- Buying, selling, sending, closing an empty account and a Get paid payment were sent with real SOL on 14 December 2026 (see [Tested on mainnet](#tested-on-mainnet)). Limit orders were only run as dry runs: the test wallet held less than Jupiter's $5 minimum.
- The Blink answers to the Actions spec. It has not been registered or seen unfurled on X yet.
- Alerts and the re-check of watched tokens run while Zolvy is open in a tab. They do not reach you when it is closed.
- Tested in Brave (Chromium) at desktop and phone sizes, with a full run of browser tests before each release: the simple and full views, the first visit, every page loading without errors at 1440 and 390 wide, Ask Zolvy, swaps up to the dry run, and the extension. Not yet tested on a physical phone or in Safari.
- The extension was tested in Brave with stand-in pages that carry the markup of X, pump.fun, CoinGecko and DEX Screener plus a plain blog, and on the real GeckoTerminal, Birdeye, CoinGecko, pump.fun, DEX Screener and Solscan pages (75 checks: buttons, the panel's five tabs, trading with a real wallet's balance read by its public address, a wallet report, selection, right click, the popup, the side panel page and switching a site off). An earlier version was tested on the real pump.fun and GeckoTerminal pages; X needs a login and CoinGecko, Solscan and GMGN show a bot check to automated browsers, so those were not driven for real.
- Ask Zolvy runs on Groq's free tier, which allows about 8,000 tokens a minute per model, roughly three questions a minute. When the first model is out of allowance the second answers; when both are, the reader is told to wait a few seconds.
- The answer describes what the data shows. It is not advice, and a token that reads Clear can still lose its value.

## Versions

The app's version is in `package.json`. Zolvy Check has its own, in `extension/manifest.json`.

- **0.1.5** (December 15, 2026): fixes from a review on three phones (iPhone 13, iPhone SE and Pixel 7, plus 320 pixels wide). Tiny prices are written out in full ($0.000001816) instead of a small number counting the zeros. Every text box on a phone is at least 16 pixels, so an iPhone no longer zooms in on it. The section chips and the alert box sit below the top bar when Zolvy is opened from an iPhone home screen. Send money home shows what they receive right under the amount. The Buy button and the AI note under an Ask answer are no longer hidden behind the question box. The Pulse board fits a phone and its button says Buy. The alert box dims the page, closes on a tap outside or Escape, and holds the page still. On a phone, the extension page offers to send its link to your computer and loads still pictures until you tap Play. One look for every list box, a neutral headline price, search that puts Solana tokens first and leaves out same-named coins on other chains in the simple view, one format for money and dates, larger tap targets, and the name Wallet everywhere.
- **0.1.4** (December 15, 2026): every GIF on the extension page recorded again with the current Zolvy Check, and a demo feed of made-up accounts for the ones that need a social feed. Zolvy Check 0.4.3: the alert step that doubles the price reads 2x.
- **0.1.3** (December 15, 2026): keyboard characters only in figures. Negative numbers use a plain minus sign, and price changes no longer start with a triangle (the sign and the colour show the direction). Zolvy Check 0.4.2 does the same.
- **0.1.2** (December 15, 2026): keyboard characters only. Raised dots between short facts are now commas or semicolons, and the tick and cross next to Clear and Walk away are drawn icons, in the app and in Zolvy Check 0.4.1.
- **0.1.1** (December 15, 2026): one figure for the money in a token's pools. The token page showed two amounts for the same thing (for LDR, $14.16K at the top and $25.51K in the answer) because they came from two different CoinGecko figures. The top strip, the Numbers section, the compare tool, the token card widget, the watchlist and pool alerts now all use the figure the checks judge, so a pool alert is checked against the same number it was set from. Short addresses are written with three dots (63SE...pump), the coin table's sort direction is drawn as an icon, and the keyboard list says Up and Down. The first GIF on the Browser extension page was recorded again on CoinGecko with the new Clear wording.
- **0.1.0** (December 12 to 15, 2026): the first version and its updates, with Zolvy Check 0.4.0.

## Where things are

```
.github/workflows  CodeQL, the security audit, the secret scan and the virus scan
docs               the architecture diagram (diagrams.net) and the README screenshots
scripts            packing the extension zip, and the extension audit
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
SECURITY.md        what is protected and how to report a problem
```

## License

[MIT](LICENSE). Use it, change it and share it; keep the copyright notice.

## Credits

Market, token, pool, holder, trade and wallet data by [CoinGecko](https://www.coingecko.com). Swaps and limit orders through [Jupiter](https://jup.ag). Ask Zolvy's model runs on [Groq](https://groq.com). Market mood from [alternative.me](https://alternative.me/crypto/fear-and-greed-index/). Charts drawn with [Lightweight Charts](https://www.tradingview.com/lightweight-charts/). Share cards use the Figtree and Unbounded fonts (SIL Open Font License). Demo video music: "Futuristic View" by SergePavkinMusic ([Pixabay Content License](https://pixabay.com/music/corporate-futuristic-view-198436/)).

Built from scratch during the hackathon, December 2026.
