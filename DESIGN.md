# Zolvy design contract

Direction chosen by the owner: **Terminal on wallet bones**. It started as Soft wallet (Phantom-shaped) and the owner then asked for a
terminal: many boards, dense tables, a full menu. Colors and type are unchanged. Currency: **USD**.
Every UI value comes from this file. Change the file first, then the code.

## Subject and scene

Zolvy is the Solana market in your pocket with a plain answer before you buy. The user holds a phone in one hand,
is new to crypto or tired of dense terminals, and wants to see what they own, what is moving and whether a token
is easy to get out of.

- Mode: **Operate**, shaped like the wallet apps people already know.
- Should feel: calm, friendly, clear. Must not feel: casino, hacker terminal, neon.
- One build runs as a website, an installed desktop app (PWA) and an Android APK (Trusted Web Activity).

## Color roles

| Role | Light | Dark | Use |
|---|---|---|---|
| Canvas | `#F4F5FB` | `#0F1020` | Screen background |
| Card | `#FFFFFF` | `#191B30` | Grouped content |
| Raised | `#E9EBF5` | `#24273F` | Secondary buttons, controls in cards |
| Line | `#E1E3EF` | `#2A2D47` | Row dividers only |
| Text | `#14162B` | `#F1F2FA` | Primary text |
| Muted | `#5A5F7A` | `#9EA3BF` | Labels, secondary text |
| Brand fill | `#2B3FE0` | `#4F62FF` | Primary button (white text), logo |
| Brand text | `#2B3FE0` | `#97A3FF` | Links, active tab, focus ring |
| Up | `#0B7A4B` | `#3DCB8A` | Price rose |
| Down | `#C4283A` | `#F0616D` | Price fell |
| Caution | `#8A5A00` | `#F2C14B` | Worth a second look |

- Up and down always carry an arrow and a sign. Zero change is muted.
- No gradients, glass or glow. Follows the system theme; both themes are composed, not inverted.

## Type

- **Unbounded** (500, 700) for the balance, screen titles and the wordmark. **Figtree** (400 to 700) for everything else.
- Scale: 12, 14, 16, 20, 28, 40. Tabular numerals on every number. Inputs never below 16.
- USD with units always shown. Tiny prices are written out in full with four significant digits (`$0.000001876`), never a
  small subscript count of zeros. Amounts of money (worth, profit) are whole cents. A plain minus sign, in front of the
  dollar sign (`-$0.20`, `-2.95%`).

## Space, shape, motion

- 4 px scale. Screen padding 16. Section gap 24. Touch targets at least 48 px.
- Radius: 14 cards, 14 inputs, full for buttons, chips and search. Cards sit on the canvas with no border or shadow.
- Selects have no system look: the field's own shape with a chevron in the muted colour, drawn by globals.css.
- Motion 150 to 260 ms, `cubic-bezier(.2,.8,.2,1)`, transform and opacity. Reduced motion turns all of it off.
- Named motion, all CSS only so nothing waits on a script to appear: rows settle in with a short stagger (`anim-in`), a price that
  changed glows in its direction for 700 ms (`flash-up`, `flash-down`), bars fill from the left (`grow-x`), live boards carry a
  pulsing dot (`live-dot`), menus pop in (`pop-in`, `sheet-in`), tiles lift on hover (`lift`), the Home ticker drifts and pauses
  when pointed at (`marquee`), chart lines draw in (`draw`), chart columns rise (`grow-y`), rings sweep to their value (`ring`).
- Icons: lucide, 18 px in menus and headings, 16 px inside buttons, always beside a text label.
- Loading: skeletons shaped like the final layout. Buttons that are working show a spinner and a verb.

## Layout

- Phone: top bar (logo, search, Menu), one column, bottom bar with 5 quick tabs. Menu opens every page in a full sheet.
  One-column grids are written `grid-cols-1` with `min-w-0` on their cells, so one long unbroken line cannot push a card past the screen.
- 1024 and up: fixed side menu (232 px) in five groups (Markets, Live, Tools, Follow, You), top bar with search and the active wallet.
- Long pages carry an "On this page" row of chips under the top bar. It stays in view and each chip jumps to its section.
- A wallet is shown with its avatar: a small picture made from the address, so the same wallet looks the same everywhere.
- Boards are real tables. Columns drop from the right as the screen narrows; the token, price and 1 hour change always stay.

## Two views

The app has one job for a newcomer: check a token before buying it. Everything else is for people who ask for more.

- **Simple** is what every new visitor gets. The menu has twelve entries under plain names: Home, Check a token, Ask Zolvy,
  Watchlist, Alerts, Wallet, Get paid, Your week, Send money home, Browser extension, Learn the words, Settings. The phone tabs are Home, Check, Ask, Watchlist,
  Wallet.
- Home in the simple view is one headline, one box to type a name or paste an address, the three possible answers, live
  examples of the answer, the wallet in dollars and the three things to do with an answer. No boards, no tables.
- A token page in the simple view is the answer, the chart, buy or sell, "At a glance", the checks and "About". It ends with a
  card that says what the full view adds and a "Show the full view" button.
- **Full** adds the live boards, the trader tools, limit orders and every detail on a token page: 39 menu entries in five groups.
- **First visit.** A new visitor is asked once, in a dialog over the page: "How do you want to use Zolvy?" Two large choices,
  Simple first with "Best if you are new to crypto" and the focus on it, Full second. Under them: "You can switch any time in
  the menu or in Settings." Escape, or a tap outside the dialog, keeps Simple. The dialog is in the page from the first byte
  and shown before the first paint, so it never pops in late, and its buttons work before the page's scripts have loaded.
- The switch is at the foot of the side menu, in the phone menu and in Settings. The choice is kept in a cookie for a year, so
  the server sends the chosen view from the first byte.
- The server builds only the chosen view: a part of the other view is never fetched, rendered or sent. Switching asks the
  server for the page again in one round trip. Until it arrives a thin Brand bar runs along the top of the screen and the
  pressed button shows a spinner.
- The menu, the phone tabs and the switch are in the page for both views, and the view set on the root element before the first
  paint picks one, so the menu never flashes the other view.
- Every page stays reachable in both views by search and by address. The simple view hides entries, it does not lock doors.
- New features go into the full view unless a newcomer needs them to get or act on an answer.

## Ask Zolvy

A page where the reader asks in their own words and gets the same plain answer the token page gives, put together by an AI
agent that uses Zolvy's own tools: search, the 19 checks, a wallet report with the last 7 days, what trades most, the market
today, a Jupiter quote, and a converter between tokens and money (USD, EUR, GBP, IDR and others).

- Empty, it shows one line of help and five example questions as chips. "How did my wallet do this week?" only shows when a
  wallet is added. A chip that needs an address fills the box and puts the cursor after it, it does not send.
- While it works it lists each step in plain words with a spinner that turns into a check ("Running the checks on BONK").
  Then the answer: one sentence first, at most four short bullets, one line on what to do next. Under it, a card for each
  token it checked (answer, risk score, exit meter, price) with Open the full check, Watch and Buy, and a card for a wallet.
- Buy opens the token page with the amount filled in. The agent never signs, sends or holds anything.
- The swap takes its amount in SOL or US dollars, SOL first. A sale is a share (25%, 50%, 75%, All) or a value in the same
  unit. Available shows the wallet's SOL or token with its worth, with Min (0.001 SOL), 25%, 50%, 75% and Max (which keeps
  0.01 SOL back for fees). An amount above the balance or below the minimum says so and cannot be quoted.
- The box sits under the thread; Enter sends, Shift+Enter adds a line. While an answer is on its way the send button is a
  Stop button. A failed answer says so in one sentence with "Try again"; a busy AI service is tried once more by itself.
- Under every answer: "Written by an AI model from Zolvy's checks and CoinGecko data. It can be wrong and it is not advice."
  and the CoinGecko credit. Numbers in an answer only ever come from a tool; the model is told never to make one up.
- It is one entry in the menu ("Ask Zolvy") and one phone tab ("Ask"). The token check stays the main thing; asking is
  another way in.

## Browser extension

"Zolvy Check" for Chrome, Edge and Brave: the answer comes to the page the reader is already on. It never asks for a wallet,
a key or a password, and it only reads Zolvy's own API.

- Getting it: on wide screens the top bar has "Get the extension" in both views; it is a menu entry in both views; Home's
  card has a Download button and "How it works". Download always means the zip itself (`/zolvy-check.zip`, packed from the
  `extension` folder at build time), so the version on the page is the version in the file.
- The Extension page introduces it in full: a top with one sentence, Download Zolvy Check (with the version, the size and
  "Chrome, Edge and Brave on a computer") and a GIF of the button and its panel on a real CoinGecko page. Then one block per
  thing it does (a button next to every address and ticker, the checks behind an answer, trading with the wallet's balance,
  several panels, selecting an address, the toolbar popup), each with a short title, two sentences, three points and a GIF
  recorded from the extension itself. Then the four install steps with Download again, where it shows, what it never does,
  and short answers to common questions. GIFs load lazily with their size set, and a reader who turns motion off gets a still
  frame instead.

- On any site, every Solana address gets a small button right after it: the Zolvy logo as a 16px square, then the answer
  ("Clear 6" after a drawn tick) or, before it is known, "Check". Shortened addresses such as HXC3...pump get one too when the full address
  is in the link or attributes around them. Addresses that come into view are checked by themselves when they are likely
  tokens (a vanity ending such as pump, a post on X or Telegram, a link to a token page, or a page with few addresses);
  others say "Check" until tapped. Wallets, programs and token accounts are named as such ("Wallet") from one RPC call,
  without spending CoinGecko calls.
- On a token page of pump.fun, GMGN, DEX Screener, Birdeye, Axiom, Photon, BullX, Jupiter, CoinGecko, GeckoTerminal,
  Solscan and others, a pill sits at the bottom right with the answer ("Clear, risk 6" after a drawn tick) in the answer's colour, a
  skeleton and "Checking" until it arrives, "Offline, tap to retry" when Zolvy does not answer. Pool addresses in the
  address bar are turned into the token they trade.
- Selecting text that holds an address shows a "Check on Zolvy" button; right click offers "Check on Zolvy" too.
- On X, Telegram Web and Discord every ticker ($NIO, $BONK) gets the button right after it (at the end of the message,
  naming the ticker, where the ticker is not a link). Money such as $852,000 and $SOL or $USDC never do. A ticker is
  matched strictly by its exact symbol: the address CoinGecko lists for the coin first; a coin ranked in the top 300
  elsewhere says "Not on Solana"; otherwise the Solana token with that symbol and the most pool money (at least $5K);
  else "No token". A matched ticker's panel says at the top how it was matched and how many other tokens share it.
- Panels stay open until the reader closes them with the drawn close button (or Escape while working in one). A tap outside does not close
  them, so several tokens can be open side by side (up to eight; a ninth closes the oldest). Each panel moves by its top bar
  (a grip at the top shows where to hold), keeps that bar on screen, and minimizes to the bar with the answer in it
  ("Clear 4" after a drawn tick). Tapping a panel brings it to the front; tapping an address whose panel is open brings that panel back.
- A tap opens the panel, with tabs: Check (answer, meter, six numbers, every check grouped by question, each opening to
  why it matters and what to do), Chart (All, the token's whole price record, then 5m to 1d, a price line with a
  crosshair and the dates it covers, price moves, buys and sells), Trade (Buy or
  Sell, the amount in SOL or US dollars with SOL first, the wallet's available SOL or token with Min, 25%, 50%, 75% and Max,
  a warning above the balance or below the 0.001 SOL minimum, and a live Jupiter quote; a buy also shows what selling
  straight back returns), Ask (Ask Zolvy with the token in context) and Alerts and more (price alerts, a notice when the
  answer changes, links into every section of the token page). A star adds the token to the extension's watchlist. A
  wallet gets its report and its biggest holdings. The trade itself is signed in Zolvy: the button opens the token page
  with side, unit and amount filled in (?side=, ?sol= or ?usd=, ?pct=). The extension never signs.
- On a token page the token's name in the page's own heading gets the Zolvy button too, so it shows even where the page
  never writes the address out (GeckoTerminal, Birdeye, CoinGecko). Pages that redraw themselves get the pill and that
  button put back. Where the site cuts the name short with dots (GeckoTerminal), the button sits just after the
  name's box, never inside it, so it is not cut off with the name.
- The wallet's public address comes from Zolvy (the active wallet is marked on the page for the extension) or is pasted in
  the popup's Settings. Nothing else about the wallet is read.
- Everything the extension draws lives in a shadow root, so the site's styles cannot reach it and it cannot reach the site.
  It follows the system's light or dark theme with the same colour roles as the app.
- The whole Zolvy app opens in the browser's side panel (or a new tab, by choice), so every feature is next to any page.
- The popup has Check (an address or a name, the addresses found on this page, recent checks), Watchlist, Trending (with
  answers, and an "Only Clear" filter), Ask and Settings (the wallet's public address, every site on or off,
  this site on or off, checking by itself on or off, side panel or tab, and Developer mode). A new reader has nothing to
  set up: answers come from Zolvy online and the header says "Connected to Zolvy". Only Developer mode, off by default,
  shows the Zolvy address with Zolvy online and This computer; switching it off goes back to Zolvy online. The Extension page on a Zolvy site can point the extension
  at itself with one button, which is how it follows Zolvy to a new address.

### Version 0.4: your money and your week

- The extension keeps the reader's money (`cur`) in its settings: picked in the popup's Settings ("Your money", a select under
  Your wallet) or taken from Zolvy itself, which puts the chosen money on its root element (`data-zolvy-money`) the way it
  puts the active wallet's address.
- The token panel's price row gets a second, muted line "About Rp 3.731" when the money is not dollars. "Alerts and more"
  labels both price fields with the money ("When the price goes above, in IDR"), its placeholders and quick steps work
  in it, and an alert keeps the money it was set in. An alert saved in another money is listed as it was saved, with one
  line saying that saving again sets it in the new money. In rupiah, dong, yen and won a dot or comma is read as a
  thousands mark.
- With a wallet saved, the popup's Check tab opens with a "Your week" box (Raised): the wallet's worth in the reader's
  money, the 7 day change in Up or Down, one line on the week's trades and on token permissions (Caution when an app can
  still move tokens), and "Read your week" (plus "Check permissions" when needed). Under the lists, "Money tools in Zolvy"
  pills open Get paid, Send money home, Your week, the tax report and the savings plan.
- Notices: a weekly "Your weekly digest is ready" with the week's change in the reader's money (opens the digest), price
  alerts worded in the alert's money, and "Convert with Zolvy" on a right click of selected text, which answers in a
  notice: the amount in the reader's money, in dollars and in SOL. Each alert or answer change adds one to a Brand badge
  on the toolbar icon, cleared when the popup opens.

## Risk meter

A token's risk score from 0 to 100, worked out from the checks. One track split into four bands at their real widths:
Low 0 to 11 (Up), Moderate 12 to 34 (Caution), High 35 to 64 (Down at 70%), Severe 65 to 100 (Down). The band the score falls in
is at full strength, the others at 30%. A round marker sits at the score. The number is set in Unbounded in the band's color and
always reads "N of 100" with the band's name beside it. It appears with the check result, never on its own.

Checks are grouped under five questions. Each check is one row that opens (native details, no script) to show why it matters,
how it is judged, what the reader can do, and the points it added.

## Search boxes

Every box that takes a token or coin lists matches from the first letter, in a popover under the box. Tapping an empty box lists
what is trending. Rows show the logo, symbol, name, price and one size figure (pool money for a token, rank for a coin), grouped
under "Solana tokens" and "Coins". Arrow keys move, Enter picks, Escape closes. The first rows come from a starter list held in
the browser, so nothing waits on a request.

## Live boards

Boards that refresh on their own show a pulsing dot with "Updated Ns ago" and a Pause button. A row that changes place slides
there over 360 ms, a price that changed glows in its direction, a row that just arrived carries a "New here" tag until the next
refresh. On phones a board with several columns shows one at a time behind three tabs.

## Following

Follow is a filled brand button. Once followed it is replaced by two things side by side: a "Followed" mark (Up on a 15% Up
tint, with a check) and a plain "Unfollow" button, so the state and the way out are both on screen.

## Columns and blank space

No screen shows a blank side. Where two columns sit side by side, the shorter one follows the page: it scrolls until its last
line is on screen and then stays, and both end together. A page with nothing of the reader's own yet (no wallet, no watchlist,
nobody followed) shows a live sample of what it does instead of an empty box. Pages whose content is one list use a single
column, with any second list under it as a grid of tiles.

A column that follows the page must span every row of its grid. The browser holds a sticky grid item inside the whole grid, not
inside its own row, so a sticky item that covers only the first row slides over the rows below it.

## Token page

Two columns from the laptop size up. The wide column reads top to bottom: check result, lookalikes, chart, numbers, checks,
top traders, latest trades, holders, who made money, your note, pools, about. The side column is one piece for the whole page
height and follows the page: swap, limit order, "At a glance", then order flow directly under it. On a phone the side column
sits between the chart and the numbers. The jump links are in the same order as the page.

Order flow is one card: the split of the last hour as a two colour bar, then the latest trades with no inner scrollbar. It
shows 12 rows and a "Show all" button. Each row is time, side, amount and the wallet picture, with a faint bar behind the row
for its size next to the others.

## Rows on a phone

Nothing a reader needs is cut off with dots or pushed past the edge of the screen. A row of figures breaks between figures, not
inside one. When a row has two actions (Follow and Copy, or Followed and Unfollow) and no room beside its text, the actions
take a line of their own under the text. A strip of facts becomes a grid of three across. A row of chips that scrolls sideways
fades at its right edge to show there is more. A panel that drops from a button is pinned across the screen under the top bar,
so it cannot open past an edge. Every list that is a grid states one column for phones and its cells can shrink.

## Charts

Charts are plain SVG and arrive with the page. A line (7 days of price, 30 days of mood) draws itself in and carries a 14% fill.
Columns (trades per hour) rise from the baseline, the tallest at full strength and the rest at 55%. Bought and sold over time
are columns above and below one line, in Up and Down. A share of a whole is one bar cut into parts with a legend. A ring holds
one number out of 100. Gains and losses in a list are bars that grow right or left from a center line. Every chart has a text
label that states what it shows, and the numbers it is drawn from are on the page as text.

The candle charts on a token page and a coin page open on All: every candle CoinGecko keeps, from the first one to now,
never only the latest days. A token CoinGecko lists as a coin uses the coin's own record when it reaches back before the
pool opened (BONK from December 2022); any other token uses its pool from the first trade. All picks the candle size that
fits the whole life (1 minute for a pool a few hours old up to 1 day, 4 days for a coin's full record). The other buttons
pick a candle size and open on the latest 1,000 candles; dragging the chart to the right loads the older ones, page by
page, back to the first trade. A line under the chart names the first day shown and the candle size, and says when the
start is reached. The extension's Chart tab opens on All the same way. The holders line covers the token's whole life in
weekly counts, or the last 30 days in daily counts for a token too young for that.

Stat tiles count up to their value once, over 700 ms, when they first come into view.

## Share previews

A Zolvy link pasted into X, Telegram or Discord unfurls into a 1200 by 630 card on the dark canvas, never a bare link. Every page
has the site card: the logo, "Check a Solana token before you buy it" in Unbounded, the three answers as pills in
their colors (Clear in Up, Slow down in Caution, Walk away in Down) and the address. A token page has its own card: the token's
logo, symbol and name, its price, the answer as a large pill in its color with "Risk N of 100", the one line summary, and
"Data from CoinGecko" at the foot. Cards use the app's own fonts (Figtree, Unbounded) from `assets/fonts`. Spot coin pages use the site card with the coin's own title and line. Each card has a text
alternative that says the same thing.

## Switches, alerts and errors

A choice that takes effect at once is a switch (a 48 by 28 track inside a 44 tall button, Brand fill when on), not a checkbox
with a Save button.
An alert that fires, and a change in a watched token's check result, show as a card at the top right (top of the screen on a
phone) with a bell on Brand fill, a link to the token and a dismiss button. Trader notices keep their place at the bottom.
A page that fails to render keeps the menu and search, says what most likely happened, tries again once on its own, and offers
"Try again" and "Go to Home". A section that fails says so in one sentence inside its own card; it never takes the page down.

## Loading that looks after itself

The reader is never told to reload the page. Every part that can fail tries again by itself and says so.

- A part still on its way is a skeleton. After two failed tries it adds one line under the skeleton, with a spinner:
  "Trades are slow to arrive. Still trying." and a "Try now" button. It keeps trying, a little longer apart each time
  (4, 8, 15, then every 30 seconds).
- A part that was on screen stays on screen when its refresh fails. A small note says the list is from a moment ago. The
  list is never swapped for an error.
- A part the server could not put together says what it is, then "Trying again by itself." It asks three times (after 4, 10
  and 25 seconds). Only after that does it say "It is still not loading." and show a "Try again" button.
- When some of an answer is still on its way (holdings of a slow wallet), what has arrived is shown, with "Still reading 2
  wallets. This fills in by itself."
- Only a request that is itself wrong (no token at that address) ends in a plain sentence with no retry.
- Anything kept on the device (watchlist, alerts, followed wallets, copies, notes) is read once the page has woken up. Until
  then its place is a skeleton, never its empty state, so a reader with a full list never sees "Nothing here yet" flash. A
  Watch or Follow button is a skeleton pill for that moment rather than showing the wrong state.
- A spinner is a grey ring with an arc in the text colour, so it shows on both themes and on a Brand button.
- Moving to another page that takes longer than 150 ms draws a thin Brand bar along the top of the screen until the new page
  or its skeleton is on screen, so a tap or an Enter never looks ignored. Fast moves show nothing, so it never flickers.
- A part of the page that wakes up after the saved wallets were read first draws itself as the server did (nothing read yet),
  then again with the wallets, so the server's picture and the browser's always match.

Behind this: every call to a data provider waits its turn, is given up on when it hangs, and is tried again when the failure
is one that passes. An answer that is missing a part because of such a failure is remembered for seconds, not minutes.
Reads from the browser are tried three times before a part counts as failed. Nothing that builds, signs or sends a
transaction is ever repeated by itself.

Before any wallet is asked to sign, the transaction is run on the network as a dry run. One that would fail stops there, with
the reason in plain words and "Nothing was sent".

Every transaction Zolvy sends (a swap, a send, a payment, a limit order or its cancel, closing empty accounts) opens a receipt over the
page, the proof that it went through. "Sent" is never the last word: the receipt asks Solana until the transaction is
confirmed. While it waits it shows a spinner and "Confirming on Solana". Once confirmed its title names what happened
("Buy confirmed", "Sell confirmed", "Send confirmed", "Payment sent", "Limit order placed", "Order cancelled", "SOL reclaimed", "Permissions removed", "USDC account opened") next to a
check on a 15% Up tint, the local time it was confirmed,
and what left and what arrived in the wallet as read from the confirmed transaction itself, not from the quote, then the
network fee and any deposit a new account took, with one line on whose account holds it and when it comes back. The transaction's short signature sits under it with a
Copy button, and "View on Solscan" is the main button with "Done" beside it (stacked on a phone). One that failed on chain
reads "Failed on Solana" next to a cross on a Down tint, gives the reason, and says nothing moved but the network fee. If Solana has not
confirmed it after 90 seconds the receipt says so, keeps checking, and still links to Solscan. Several wallets at once give
one receipt with a row per wallet. Escape, Done or a tap outside closes it. Icons are SVG, never check or cross characters.

## Pay with any token

A shop prices something in its own money and a customer pays with whatever Solana token they hold. The shop always receives
USDC. Two screens, one job each.

- **Get paid** (`/pay`, for the shop). One form: shop name, the wallet that receives USDC (the active wallet by default),
  price, money (EUR, GBP, CAD, AUD, MYR, NGN, PHP first, then others), and an optional "What for". The money is a select, the
  price is a 16 px input with the money's own format shown under it ("Rp 12.500", "RM 12.50"). The live rate sits under the
  form: "1 USDC = 0.9273 EUR, CoinGecko, updated 14:02". Pressing "Make the payment link" shows the result card: a large QR
  code of the checkout link on white, the price as the title, "Copy link", "Open the checkout" and "Share". Beside it (under
  it on a phone) a status card with a live dot: "Waiting for payment" until the USDC lands, then a check on a 15% Up tint,
  "Paid", the USDC received, who paid, the local time and "View on Solscan". A second, smaller QR is the Solana Pay code
  for wallet apps that scan to pay with SOL. Links made on this device are listed below with their status, newest first.
- A shop wallet with no USDC account yet gets a Raised box under the wallet field: one Caution line (swaps cannot pay into
  it; customers paying with USDC still work and open it) and "Open its USDC account for 0.000754 SOL from <wallet>" (the deposit read from Solana), which
  runs the dry run, asks the active wallet and opens the receipt ("USDC account opened").
- **Checkout** (`/pay/c`, for the customer). The title is the price in the shop's money and the shop's name ("Pay
  12,50 EUR to Kopi Senja"), then "What for" and what the shop receives ("They receive 13.48 USDC"). Then "Pay with": the
  active wallet's tokens as rows (logo, symbol, what you hold in dollars), USDC and SOL first. Choosing a row quotes it:
  "You pay about 0.2361 SOL", at most (with slippage room), the swap's cost over the CoinGecko price, the pools' money and
  the Exit meter, and one verdict line: Up for enough pool money, Caution for thin pools, Down for a token that is refused
  (under $5,000 of pool money, or a price impact over 5%). A refused token cannot be paid with; the main button says why.
  The main button is "Pay 12,50 EUR with SOL". It runs the dry run, asks the wallet, then opens the receipt ("Payment
  sent"). After it confirms, the page shows a large check, "Paid", the shop's name and the time, to show the shop.
- **Split the bill.** A select under "What for": "No, one payment" or "Between N people, 3.15 EUR each". A split makes one
  link per person (an equal share rounded up to the cent, each with its own tag) and a "Split between N" card: a row per
  person with a number that turns into a check on an Up tint when that person has paid, "Copy link" and "QR".
- **Poster.** "Print a QR poster for the counter" opens a plain printable page: shop name, price, a large QR code, "Scan to pay
  with any Solana token" and one line on how it works. Its Print button is hidden on paper.
- No wallet connected: the checkout says so in one line with "Connect or create a wallet" and the Solana Pay QR for a phone
  wallet app.
- The link holds the whole request (shop wallet, price, money, name, a four digit tag and the time it was made). Nothing is
  stored on a server: the shop's page finds the payment by the tag in the four digits of USDC below one cent.

## Your week, tax report and the real thing

- **Your week** (`/digest`). One wallet (the active one, any of the user's wallets as chips, or a pasted address). The value
  in Unbounded 40, the 7 day change under it with its sign and arrow, then "Your week in plain words": short sentences built
  from the numbers by code, never by a model (worth now against the same tokens a week ago, the biggest lift and drag, the
  week's trades and their profit, open profit, thin pools, tokens worth twice their cost). Under them "Copy as text",
  "Share" and "Remind me every Monday" (a calendar file with a weekly event that opens the page). Then two cards: "What
  moved it" (each holding now against a week ago) and "Trades this week" (four tiles).
- **Tax report** (`/tax`). Wallet, tax year, money and cost method (First in, first out or Average cost, a two part
  switch). Four tiles (Sales, Proceeds, Cost, Gain or loss in Up or Down), one Caution line for sales with no earlier buy,
  "Download gains (CSV)" and "Download every swap (CSV)", then a table of every sale (date linked to Solscan, token and
  amount, proceeds, cost, gain, days held; cost and days drop on a phone). It ends with how it is worked out and that it is
  not tax advice.
- **Show in.** Pages that sum things up (Your week, Tax report) have a "Show in" select for the reader's money. The choice is
  kept on the device and shared by both pages. Prices on boards stay in dollars.
- **Price against the real thing** (top of `/stocks`). Three tables: gold and silver tokens against the metal's spot price,
  xStocks against other issuers' tokens of the same share, stablecoins against the money they track. Columns: token and
  price, the real thing and its unit (drops on a phone), the gap ("On par" under half a percent, Caution from 2%), and the
  Exit meter with the money in its Solana pools, or "Not on Solana".

## Savings plan, token permissions and widgets

- **Savings plan** (`/save`). A form (coin, amount each time with "Show in", how often, starting) beside the result: what it
  is worth in Unbounded 40, the gain with its sign against what was put in, a two line SVG chart (worth in Brand text,
  put in as a dashed Muted line, drawn in with `draw`), four tiles (Buys, Coins held, Average price, All on day one) and a
  line that past prices do not tell future ones.
- **Token permissions** (`/permissions`). The active wallet's token accounts that another address may move tokens out of
  (SPL delegates). None: a shield on a 15% Up tint and "No app can move your tokens". Some: a shield on a Caution tint, a
  row per token (what it may move, by whom, linked to Solscan, what you hold) and one button, "Remove all permissions",
  which runs the dry run, asks the wallet and opens the receipt ("Permissions removed").
- **Widgets** (`/widgets`). Two cards: a token card for any site (address, theme, a live preview in an iframe, the code with
  "Copy the code") and a pay button for a payment link. The token card itself is a small standalone page at
  `/widget/t/<address>`: logo, symbol, price, 24 hour move with an SVG arrow and sign, the check's answer as a pill in its
  colour, the Exit label and "Checked by Zolvy. Powered by CoinGecko API.". It follows the visitor's theme unless told,
  reloads every minute and opens the token in Zolvy.

## Your money, Home cards and money tools

- **Your money.** One choice for the whole app, in Settings at the top ("Your money", a select that takes effect at once,
  with today's rate beside it) and as "Show in" on the pages that sum things up. It changes the wallet on Home (the big
  number in that money, dollars under it), Your week, the tax report, the savings plan, the converter ("About Rp 3.250"
  under the dollar price), the token page (the same line under the live price) and price alerts. Board prices stay in dollars.
- **Price alerts in your money.** With a money other than dollars chosen, the Alert panel's "Rises to" and "Falls to" show
  the price now in that money, the box is labelled with its code (IDR), the quick steps work from it, and a line under the
  box shows the amount as it will be kept ("Alert at Rp 4.000"), so a reader who types 4.000 for four thousand sees it read
  as four. The check turns the live dollar price into that money at CoinGecko's rate each time, so a move in the rate
  counts too. The notice and the Alerts page name the price in that money. Pool alerts stay in dollars.
- **Home with a wallet** gets two more cards under the wallet: **Your week** (the 7 day change with its arrow, two
  sentences from the digest and "Read your week"; a Brand "New this week" pill until the week's digest is read) and
  **Goal** (a goal in the reader's money: a progress bar that grows in, "Rp 1.200.000 of Rp 5.000.000, 24% there", what
  is left, Change and Remove; "Reached" on a 15% Up tint at 100%). Without a goal it is a short form: what for and how much.
- **Weekly digest notice.** Once a week, when a wallet is connected and the week's digest has not been read, a card at the
  top right (top of the screen on a phone) says "Your weekly digest is ready" with the week's change in one line. Reading
  the digest or dismissing the card keeps it away until next Monday. It appears a moment after the page settles.
- **Send money home** (`/remit`). You send (amount and money), they get it in (money), a "Swap the two" button. The result:
  what they receive in Unbounded 40, then three numbered steps (into USDC at its rate, sent on Solana with the network fee in
  the sender's money, out of USDC at its rate) and two buttons, "Send USDC from my wallet" and "Ask someone to pay me".
  Under it, "One USDC around the world": every money with what one USDC buys and its 24 hour move.
- **Tip jars.** On Get paid, a switch "Customer chooses the amount" hides the price and the split. The checkout then opens
  with an amount box in the shop's money (Unbounded 28) and quick picks near 1, 2, 5 and 10 dollars in that money
  ("Rp 20.000"), and the quote starts once an amount is typed. Its Blink asks for the amount too.

## Signature detail: the Exit meter

Five notches next to a token that answer "if I buy this, can I get out?". Worked out from pool liquidity.
Labels: Easy exit, Good exit, Fair exit, Thin exit, Stuck.

## Copy

English, plain words, no em dashes, no hype. Buttons are verb plus object. Errors say what failed and what to do.
CoinGecko is credited in the words of its attribution guide: "Powered by CoinGecko API", with "CoinGecko API" linked to
coingecko.com/en/api, right above or below the data it is about, once per data set and never more (one component, PoweredBy).
Other sources are named beside it in plain text ("Mood by alternative.me").
