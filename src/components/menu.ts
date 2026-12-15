// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import {
  Activity, AppWindow, ArrowLeftRight, Bell, BookOpen, Building2, CalendarDays, ChartColumn, Copy, Eye, Fish, Globe, Grid3x3, HandCoins, Home, Landmark, LayoutGrid, Lightbulb,
  MessageCircleQuestion, Monitor, PiggyBank, PlugZap, Newspaper, QrCode, Radar, Radio, Receipt, Rocket, Scale, ScanLine, ScrollText, Settings, ShieldCheck, Smile, SquareCode, Star, Swords, User, Users, type LucideIcon,
} from "lucide-react";

/** Every page of the app, grouped the way the menu shows them. Search uses the same list. */
export type MenuItem = { href: string; label: string; icon: LucideIcon; note: string };

export const GROUPS: { title: string; items: MenuItem[] }[] = [
  {
    title: "Markets",
    items: [
      { href: "/", label: "Home", icon: Home, note: "Your wallet and the market at a glance" },
      { href: "/markets", label: "Spot coins", icon: ChartColumn, note: "Top 100, hot, gainers, losers, new listings" },
      { href: "/memes", label: "Memecoins", icon: Smile, note: "Solana memes, pump.fun and AI memes" },
      { href: "/stocks", label: "Stocks and RWA", icon: Landmark, note: "Tokenized shares, treasuries and gold" },
      { href: "/categories", label: "Categories", icon: LayoutGrid, note: "The market sorted into themes" },
      { href: "/heatmap", label: "Heatmap", icon: Grid3x3, note: "What is up and down, as coloured tiles" },
      { href: "/global", label: "Global stats", icon: Globe, note: "Total market cap, dominance and mood" },
      { href: "/treasuries", label: "Company treasuries", icon: Building2, note: "Listed companies holding BTC, ETH and SOL" },
    ],
  },
  {
    title: "Live",
    items: [
      { href: "/pulse", label: "Pulse", icon: Activity, note: "New pairs and trending pools as they move" },
      { href: "/launch", label: "Launchpad", icon: Rocket, note: "Pump.fun tokens by bonding curve progress" },
      { href: "/ideas", label: "Trade ideas", icon: Lightbulb, note: "Tokens that pass a rule you can read" },
      { href: "/whales", label: "Whale trades", icon: Fish, note: "The biggest single buys and sells" },
    ],
  },
  {
    title: "Tools",
    items: [
      { href: "/scan", label: "Scan token", icon: ScanLine, note: "A risk score and every check in plain words" },
      { href: "/ask", label: "Ask Zolvy", icon: MessageCircleQuestion, note: "Questions in your own words, answered from the checks" },
      { href: "/compare", label: "Compare", icon: Scale, note: "Two tokens side by side" },
      { href: "/convert", label: "Converter", icon: ArrowLeftRight, note: "Any token to dollars and SOL" },
      { href: "/save", label: "Savings plan", icon: PiggyBank, note: "What a little every week would have done" },
      { href: "/xray", label: "Wallet X-ray", icon: Eye, note: "Look inside any wallet" },
      { href: "/versus", label: "Trader vs trader", icon: Swords, note: "Two wallets side by side" },
      { href: "/radar", label: "Risk radar", icon: Radar, note: "Your watchlist, checked again" },
    ],
  },
  {
    title: "Follow",
    items: [
      { href: "/traders", label: "Top traders", icon: Users, note: "Top memecoin wallets, known names, worth copying" },
      { href: "/smart", label: "Smart money", icon: Radio, note: "What the top wallets bought in 24 hours" },
      { href: "/copy", label: "Copy trade", icon: Copy, note: "Follow up to 10 wallets and copy a trade" },
      { href: "/monitor", label: "Monitor", icon: Monitor, note: "Everything you track on one screen" },
      { href: "/watchlist", label: "Watchlist", icon: Star, note: "Tokens you are watching" },
      { href: "/alerts", label: "Alerts", icon: Bell, note: "Told when a price or pool level is reached" },
      { href: "/news", label: "News", icon: Newspaper, note: "The latest crypto headlines" },
    ],
  },
  {
    title: "You",
    items: [
      { href: "/profile", label: "Wallet", icon: User, note: "Connect, create, import, send, receive" },
      { href: "/pay", label: "Get paid", icon: QrCode, note: "Price in your money, paid in any token, received as USDC" },
      { href: "/remit", label: "Send money home", icon: HandCoins, note: "What they receive abroad, sent as USDC on Solana" },
      { href: "/digest", label: "Weekly digest", icon: ScrollText, note: "Your wallet's week in plain words" },
      { href: "/pnl", label: "PnL calendar", icon: CalendarDays, note: "Realised profit day by day, all wallets" },
      { href: "/tax", label: "Tax report", icon: Receipt, note: "Every swap priced in your money, with a CSV" },
      { href: "/permissions", label: "Token permissions", icon: ShieldCheck, note: "Apps that can still move your tokens" },
      { href: "/settings", label: "Settings", icon: Settings, note: "Lock time, buy amount, backup" },
      { href: "/extension", label: "Browser extension", icon: PlugZap, note: "The answer next to every token address, on any site" },
      { href: "/widgets", label: "Widgets", icon: SquareCode, note: "A token card or pay button for your website" },
      { href: "/apps", label: "Solana apps", icon: AppWindow, note: "Well known apps and their addresses" },
      { href: "/learn", label: "Learn the words", icon: BookOpen, note: "Every term in one sentence" },
    ],
  },
];

export const PAGES: MenuItem[] = GROUPS.flatMap((g) => g.items);
