"use client";

import { ChevronDown, Menu, PlugZap, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useStoredList } from "@/lib/store";
import { GROUPS, PAGES, type MenuItem } from "./menu";
import { ModeSwitch } from "./mode";
import { SearchBox } from "./search-box";
import { WalletAvatar } from "./wallet-avatar";
import { useWallet } from "./wallet-provider";
import { PoweredBy } from "@/components/powered-by";

const BAR = ["/", "/markets", "/pulse", "/copy", "/profile"].map((href) => PAGES.find((i) => i.href === href) as MenuItem);
const BAR_LABEL: Record<string, string> = { "/markets": "Markets", "/copy": "Copy", "/profile": "Profile" };
const MEGA = ["Live", "Tools", "Follow"];
/** The short menu of the simple view: the pages a newcomer needs, under plain names. */
const SIMPLE: MenuItem[] = (
  [
    ["/", "Home"],
    ["/scan", "Check a token"],
    ["/ask", "Ask Zolvy"],
    ["/watchlist", "Watchlist"],
    ["/alerts", "Alerts"],
    ["/profile", "Wallet"],
    ["/pay", "Get paid"],
    ["/digest", "Your week"],
    ["/remit", "Send money home"],
    ["/extension", "Browser extension"],
    ["/learn", "Learn the words"],
    ["/settings", "Settings"],
  ] as const
).map(([href, label]) => ({ ...(PAGES.find((i) => i.href === href) as MenuItem), label }));
const BAR_SIMPLE = ["/", "/scan", "/ask", "/watchlist", "/profile"].map((href) => SIMPLE.find((i) => i.href === href) as MenuItem);
const BAR_SIMPLE_LABEL: Record<string, string> = { "/scan": "Check", "/ask": "Ask" };
const isOn = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

function Mark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <rect width="48" height="48" rx="13" fill="var(--brand)" />
      <path d="M15 16h18L15 32h18" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Links({ pathname, onGo }: { pathname: string; onGo?: () => void }) {
  const { list: unread } = useStoredList<string>("zolvy.unread.v1", 99);
  const row = (item: MenuItem) => {
    const on = isOn(pathname, item.href);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onGo}
          aria-current={on ? "page" : undefined}
          className={`flex min-h-10 items-center gap-3 rounded-xl px-3 font-semibold transition-colors ${on ? "bg-raised text-brand-text" : "text-text hover:bg-raised"}`}
        >
          <item.icon aria-hidden="true" className="size-[18px] shrink-0" />
          {item.label}
          {item.href === "/copy" && unread.length > 0 && (
            <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-[12px] text-white" aria-label={`${unread.length} new trades`}>
              {unread.length}
            </span>
          )}
        </Link>
      </li>
    );
  };
  return (
    <>
      {/* Both lists are in the page and the view on the root element picks one, so the menu never flashes the other. */}
      <ul className="simple-only">{SIMPLE.map(row)}</ul>
      <div className="full-only">
        {GROUPS.map((group) => (
          <div key={group.title} className="mt-4 first:mt-0">
            <p className="px-3 text-[12px] font-medium text-muted">{group.title}</p>
            <ul className="mt-1">{group.items.map(row)}</ul>
          </div>
        ))}
      </div>
    </>
  );
}

/** The user's picture: their active wallet's avatar, or a plain person icon before any wallet is added. */
function UserLogo() {
  const { active, ready } = useWallet();
  return (
    <Link
      href="/profile"
      aria-label={active ? `Your profile, wallet ${active.name}` : "Your profile. No wallet added yet"}
      className="press grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-card"
    >
      {ready && active ? <WalletAvatar address={active.address} size={44} /> : <User aria-hidden="true" className="size-5" />}
    </Link>
  );
}

/** App frame: side menu on wide screens, top bar with search and the user's logo, bottom tabs and a full menu sheet on phones. */
export function Shell() {
  const pathname = usePathname();
  /** Each menu remembers the page it was opened on, so moving to another page closes it. */
  const [sheetAt, setSheetAt] = useState<string | null>(null);
  const [megaAt, setMegaAt] = useState<string | null>(null);
  const { list: unread } = useStoredList<string>("zolvy.unread.v1", 99);
  const sheet = sheetAt === pathname;
  const mega = megaAt === pathname;

  useEffect(() => {
    if (!sheet && !mega) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetAt(null);
        setMegaAt(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet, mega]);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[232px] flex-col border-r border-line bg-canvas px-3 py-4 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-3">
          <Mark size={30} />
          <span className="font-display text-lg font-bold tracking-tight">Zolvy</span>
        </Link>
        <nav aria-label="Main" className="mt-5 flex-1 overflow-y-auto pb-2">
          <Links pathname={pathname} />
        </nav>
        <div className="border-t border-line px-1 pt-3">
          <p className="simple-only px-2 pb-1.5 text-[12px] text-muted">Full adds live boards, trader tools and 27 more pages.</p>
          <ModeSwitch />
          <p className="px-2 pt-3 text-[12px] text-muted"><PoweredBy /></p>
        </div>
      </aside>

      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-canvas px-4 py-2 pt-[max(8px,env(safe-area-inset-top))] lg:px-6">
        <Link href="/" aria-label="Zolvy home" className="lg:hidden">
          <Mark size={34} />
        </Link>
        <SearchBox />
        <Link href="/extension" className="press hidden min-h-11 shrink-0 items-center gap-2 rounded-full bg-card px-4 text-sm font-semibold md:flex">
          <PlugZap aria-hidden="true" className="size-4 text-brand-text" />
          Get the extension
        </Link>
        <div className="full-only relative hidden lg:block">
          <button type="button" aria-expanded={mega} aria-controls="mega-menu" onClick={() => setMegaAt(mega ? null : pathname)} className="press flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 text-sm font-semibold">
            More
            <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${mega ? "rotate-180" : ""}`} />
          </button>
          {mega && (
            <div id="mega-menu" className="pop-in absolute top-full right-0 z-30 mt-2 grid w-[720px] grid-cols-3 gap-x-2 rounded-card border border-line bg-card p-3 shadow-xl">
              {GROUPS.filter((g) => MEGA.includes(g.title)).map((group) => (
                <div key={group.title}>
                  <p className="px-2 pb-1 text-[12px] font-medium text-muted">{group.title}</p>
                  {group.items.map((item) => (
                    <Link key={item.href} href={item.href} onClick={() => setMegaAt(null)} className="flex gap-3 rounded-xl p-2 hover:bg-raised">
                      <item.icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted" />
                      <span>
                        <span className="block font-semibold">{item.label}</span>
                        <span className="block text-[13px] text-muted">{item.note}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <UserLogo />
        <button type="button" aria-expanded={sheet} aria-controls="menu-sheet" aria-label="Open the menu" onClick={() => setSheetAt(pathname)} className="press grid size-11 shrink-0 place-items-center rounded-full bg-card lg:hidden">
          <Menu aria-hidden="true" className="size-5" />
        </button>
      </header>

      {sheet && (
        <div id="menu-sheet" role="dialog" aria-modal="true" aria-label="Menu" className="sheet-in fixed inset-0 z-30 overflow-y-auto bg-canvas px-4 pt-[max(12px,env(safe-area-inset-top))] pb-8 lg:hidden">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2.5">
              <Mark size={30} />
              <span className="font-display text-lg font-bold tracking-tight">Zolvy</span>
            </span>
            <button type="button" autoFocus aria-label="Close the menu" onClick={() => setSheetAt(null)} className="press grid size-11 place-items-center rounded-full bg-card">
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <nav aria-label="All pages" className="mt-5">
            <Links pathname={pathname} onGo={() => setSheetAt(null)} />
          </nav>
          <div className="mt-6 border-t border-line pt-4">
            <p className="pb-2 text-sm text-muted">Simple keeps to the pages a newcomer needs. Full adds live boards, trader tools and 27 more pages.</p>
            <ModeSwitch />
          </div>
        </div>
      )}

      <nav aria-label="Quick tabs" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        {(
          [
            ["simple-only", BAR_SIMPLE, BAR_SIMPLE_LABEL],
            ["full-only", BAR, BAR_LABEL],
          ] as const
        ).map(([view, tabs, labels]) => (
          <ul key={view} className={`${view} mx-auto grid max-w-[560px] grid-cols-5`}>
            {tabs.map((tab) => {
              const on = isOn(pathname, tab.href);
              return (
                <li key={tab.href}>
                  <Link href={tab.href} aria-current={on ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold transition-colors ${on ? "text-brand-text" : "text-muted"}`}>
                    <span className="relative">
                      <tab.icon aria-hidden="true" className="size-[22px]" />
                      {tab.href === "/copy" && unread.length > 0 && <i aria-hidden="true" className="absolute -top-0.5 -right-1.5 size-2.5 rounded-full bg-brand" />}
                    </span>
                    {labels[tab.href] ?? tab.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}
      </nav>
    </>
  );
}
