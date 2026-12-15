"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set; a check mark is the receipt's confirmed state)
import { ArrowLeftRight, CalendarDays, Check, Copy, QrCode, Send as SendIcon, Wallet, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import qrcode from "qrcode-generator";
import { useCallback, useEffect, useMemo, useState } from "react";
import { shortAddress, usd } from "@/lib/format";
import { addressOf, buildSolTransfer, buildTokenTransfer, newPhrase, seedFromText, toRawAmount } from "@/lib/keys";
import { isAddress, SOL_MINT } from "@/lib/address";
import type { WalletReport } from "@/lib/traders";
import { describeMinutes, useSettings } from "@/lib/settings";
import { movedAmount } from "@/lib/tx-watch";
import { AddressBook } from "./address-book";
import { useTxReceipt } from "./tx-receipt";
import { Reclaim } from "./reclaim";
import { Toc } from "./toc";
import { WorthTrend } from "./worth-trend";
import { WalletAvatar } from "./wallet-avatar";
import { useWallet, type Entry } from "./wallet-provider";
import { getJson } from "@/lib/get-json";
import { StillTrying, useLoad as useSteadyLoad, useRetryWhileFailed } from "./use-load";
import { PoweredBy } from "@/components/powered-by";

const UNLOCKS: { title: string; text: string; icon: LucideIcon }[] = [
  { title: "Your tokens in dollars", text: "Every token you hold with its value now, in one list.", icon: Wallet },
  { title: "Buy and sell", text: "Swap from one wallet or several at once, after the token check.", icon: ArrowLeftRight },
  { title: "Receive with a QR code", text: "Show your address as a code someone can scan.", icon: QrCode },
  { title: "Send SOL and tokens", text: "To any Solana address, with the fee shown first.", icon: SendIcon },
  { title: "PnL calendar", text: "Realised profit day by day, across all your wallets.", icon: CalendarDays },
  { title: "Copy a trade", text: "Open the same swap a trader made, then sign it yourself.", icon: Copy },
];
const FIRST_QUESTIONS = [
  { ask: "Can Zolvy move my money?", answer: "No. Every swap and every send is signed by your wallet, after you see what it does. Zolvy has no server that holds a key." },
  { ask: "Where is the key kept?", answer: "A connected wallet keeps its key in its own app. A wallet you create or import here is stored in this browser, encrypted with your password." },
  { ask: "What if I forget the password?", answer: "It cannot be reset. You remove the wallet and import it again with its 12 words or private key, then set a new password." },
  { ask: "Do I need a wallet to look around?", answer: "No. Markets, the token checks, traders and the launchpad all work without one." },
];
const WAYS = [
  { title: "Connect", text: "Use a wallet app you already have. Zolvy never sees its key." },
  { title: "Create", text: "Make a new wallet here. You get 12 words to write down." },
  { title: "Import", text: "Bring one in with its 12 words or its private key." },
];

const BTN = "press min-h-12 rounded-full px-5 font-semibold";
const INPUT = "mt-1 min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 text-base outline-none focus-visible:border-brand-text";

export function Profile() {
  const { ready, entries, active, setActive, remove, vault, lock, lockAt } = useWallet();
  const settings = useSettings();
  const [adding, setAdding] = useState<"connect" | "create" | "import" | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  if (!ready) return <div className="skeleton h-72 w-full rounded-[22px]" aria-label="Loading wallets" />;

  return (
    <>
    <Toc items={[{ id: "wallets", label: "Your wallets" }, { id: "add", label: "Add a wallet" }, { id: "balance", label: "Balance and tokens" }, { id: "lock-info", label: "Lock and password" }]} />
    {entries.length > 1 && <AllWallets entries={entries} />}
    {entries.length > 0 && <WorthTrend addresses={[...new Set(entries.map((e) => e.address))]} />}
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-6">
      <div className="flex flex-col gap-4">
        <section id="wallets" aria-labelledby="wallets-title" className="rounded-card bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="wallets-title" className="font-semibold">Your wallets</h2>
            {vault === "open" && (
              <button type="button" onClick={lock} className="press min-h-9 rounded-full bg-raised px-3 text-sm font-semibold">
                Lock
              </button>
            )}
          </div>
          {vault === "locked" && entries.some((e) => e.kind === "local") && <UnlockForm />}
          {entries.length === 0 && <p className="mt-2 text-muted">No wallet yet. Connect one you already use, make a new one, or import one.</p>}
          <ul className="mt-2">
            {entries.map((entry) => (
              <li key={entry.id} className="border-b border-line py-2 last:border-b-0">
                <div className="flex items-center gap-2">
                  <button type="button" aria-pressed={entry.id === active?.id} onClick={() => setActive(entry.id)} className="press flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left">
                    <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${entry.id === active?.id ? "border-brand-text" : "border-muted"}`}>
                      {entry.id === active?.id && <i className="size-2.5 rounded-full bg-brand-text" />}
                    </span>
                    <WalletAvatar address={entry.address} size={32} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{entry.name}</span>
                      <span className="block text-[13px] text-muted">
                        <span className="font-mono">{shortAddress(entry.address)}</span>, {entry.kind === "app" ? "Signs in your wallet app" : vault === "open" ? "Saved on this device" : "Saved on this device, locked"}
                      </span>
                    </span>
                  </button>
                  <button type="button" onClick={() => setConfirmRemove(entry.id)} aria-label={`Remove ${entry.name}`} className="press grid size-11 shrink-0 place-items-center rounded-full bg-raised">
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </div>
                {entry.kind === "local" && <ShowKey entry={entry} />}
                {confirmRemove === entry.id && (
                  <div role="alert" className="mt-2 rounded-2xl bg-raised p-3 text-sm">
                    <p>
                      {entry.kind === "local"
                        ? "This deletes the saved key from this device. Without your 12 words or private key, the money in it is gone for good."
                        : "This disconnects the wallet from Zolvy. Your wallet app keeps everything."}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => { remove(entry.id); setConfirmRemove(null); }} className="press min-h-11 flex-1 rounded-full bg-down font-semibold text-white">
                        {entry.kind === "local" ? "Delete wallet" : "Disconnect"}
                      </button>
                      <button type="button" onClick={() => setConfirmRemove(null)} className="press min-h-11 flex-1 rounded-full bg-card font-semibold">
                        Keep it
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>

          <h3 id="add" className="mt-4 text-sm font-medium text-muted">Add a wallet</h3>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["connect", "create", "import"] as const).map((kind) => (
              <button key={kind} type="button" aria-pressed={adding === kind} onClick={() => setAdding(adding === kind ? null : kind)} className={`press min-h-12 rounded-full font-semibold ${adding === kind ? "bg-text text-canvas" : "bg-raised"}`}>
                {kind === "connect" ? "Connect" : kind === "create" ? "Create" : "Import"}
              </button>
            ))}
          </div>
          {adding === "connect" && <ConnectList onDone={() => setAdding(null)} />}
          {adding === "create" && <LocalWalletForm mode="create" onDone={() => setAdding(null)} />}
          {adding === "import" && <LocalWalletForm mode="import" onDone={() => setAdding(null)} />}
        </section>

        <section id="lock-info" aria-labelledby="lock-title" className="rounded-card bg-card p-5">
          <h2 id="lock-title" className="font-semibold">Lock</h2>
          <p className="mt-1 text-sm text-muted">
            {vault === "open" && lockAt
              ? `Saved wallets stay unlocked until ${new Date(lockAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Each swap or send starts the count again.`
              : vault === "locked"
                ? "Saved wallets are locked. Enter your password above to use them."
                : "Wallets you create or import here are protected by a password."}{" "}
            The time is set to {describeMinutes(settings.lockMinutes)}.
          </p>
          <Link href="/settings#lock" className="mt-2 flex min-h-11 items-center font-semibold text-brand-text">
            Change the lock time
          </Link>
          <Link href="/pnl" className="flex min-h-11 items-center font-semibold text-brand-text">
            Open the PnL calendar for all wallets
          </Link>
          {vault !== "none" && <ChangePassword />}
        </section>
        {!active && (
          <section className="rounded-card bg-card px-5 py-4">
            <h2 className="font-semibold">Asked first</h2>
            {FIRST_QUESTIONS.map((q) => (
              <details key={q.ask} className="group border-b border-line last:border-b-0">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                  {q.ask}
                  <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pb-3 text-sm text-muted">{q.answer}</p>
              </details>
            ))}
          </section>
        )}
      </div>

      {active ? (
        <div className="flex min-w-0 flex-col gap-4">
          <WalletDetail key={active.id} entry={active} />
          <Reclaim key={`r-${active.id}`} entry={active} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <section className="rounded-card bg-card p-5">
            <h2 className="font-semibold">What a wallet unlocks here</h2>
            <p className="mt-1 text-muted">Everything else on Zolvy works without one. Add a wallet when you want to act on what you see.</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {UNLOCKS.map((u, i) => (
                <li key={u.title} className="anim-in flex gap-3 rounded-xl bg-raised p-3" style={{ "--i": i } as React.CSSProperties}>
                  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-card">
                    <u.icon className="size-[18px] text-brand-text" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{u.title}</span>
                    <span className="block text-sm text-muted">{u.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-card bg-card p-5">
            <h2 className="font-semibold">Three ways to add one</h2>
            <ol className="mt-2 grid gap-2 sm:grid-cols-3">
              {WAYS.map((w, i) => (
                <li key={w.title} className="rounded-xl bg-raised p-3">
                  <span className="grid size-7 place-items-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
                  <span className="mt-2 block font-semibold">{w.title}</span>
                  <span className="block text-sm text-muted">{w.text}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm text-muted">A wallet you create or import is saved in this browser only, locked with your password. Keep small amounts in it and write the 12 words down on paper.</p>
          </section>
        </div>
      )}
    </div>
    </>
  );
}

function UnlockForm() {
  const { unlock } = useWallet();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="mt-3 rounded-2xl bg-raised p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await unlock(password);
        } catch (err) {
          setError(err instanceof Error ? err.message : "That password is not right.");
          setBusy(false);
        }
      }}
    >
      <label className="text-sm font-medium">
        Saved wallets are locked. Enter your Zolvy password to swap or send with them.
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className={INPUT} />
      </label>
      {error && <p role="alert" className="mt-2 text-sm text-down">{error}</p>}
      <button type="submit" disabled={busy || password.length === 0} className={`${BTN} mt-3 flex w-full items-center justify-center gap-2 bg-brand text-white disabled:opacity-50`}>
        {busy && <span className="spinner" />}
        {busy ? "Unlocking" : "Unlock wallets"}
      </button>
    </form>
  );
}

function ConnectList({ onDone }: { onDone: () => void }) {
  const { wallets, connect, connecting, error } = useWallet();
  return (
    <div className="mt-3 flex flex-col gap-2">
      {wallets.length === 0 && (
        <p className="rounded-2xl bg-raised p-4 text-sm">
          No wallet app was found here. On a computer, install an extension such as Phantom or Solflare and reload. On a phone, open this page in Chrome with a wallet app installed.
        </p>
      )}
      {wallets.map((wallet) => (
        <button key={wallet.name} type="button" disabled={connecting} onClick={() => connect(wallet).then(onDone)} className="press flex min-h-12 items-center gap-3 rounded-full bg-raised px-4 text-left font-semibold disabled:opacity-60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={wallet.icon} alt="" width={24} height={24} className="rounded-md" />
          <span className="flex-1">{wallet.name}</span>
          {connecting && <span className="text-sm font-normal text-muted">Waiting for wallet</span>}
        </button>
      ))}
      {error && <p role="alert" className="text-sm text-down">{error}</p>}
    </div>
  );
}

function LocalWalletForm({ mode, onDone }: { mode: "create" | "import"; onDone: () => void }) {
  const { vault, unlock, addLocal, entries } = useWallet();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [name, setName] = useState(`Wallet ${entries.length + 1}`);
  const [secret, setSecret] = useState("");
  const [phrase] = useState(() => (mode === "create" ? newPhrase() : ""));
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (vault === "none" && password.length < 8) return setError("Use a password of at least 8 characters.");
    if (vault === "none" && password !== repeat) return setError("The two passwords do not match.");
    const seed = seedFromText(mode === "create" ? phrase : secret);
    if (!seed) return setError("That is not a valid recovery phrase or private key. Check for a missing word or character.");
    if (entries.some((x) => x.kind === "local" && x.address === addressOf(seed))) return setError("That wallet is already saved here.");
    setBusy(true);
    try {
      if (vault !== "open") await unlock(password);
      await addLocal(name.trim() || "Wallet", seed);
      setSecret("");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The wallet was not saved. Try again.");
    } finally {
      seed.fill(0);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 flex flex-col gap-3" autoComplete="off">
      <p className="rounded-2xl bg-raised p-3 text-sm">
        <strong className="text-caution">! Read this first.</strong> The key is encrypted with your password and saved only in this browser. Zolvy cannot recover it. A browser is less
        safe than a wallet app, so keep small amounts here.
      </p>

      {mode === "create" ? (
        <div>
          <p className="text-sm font-medium">Your 12 words. Write them on paper, in order.</p>
          <ol className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-sm">
            {phrase.split(" ").map((word, i) => (
              <li key={i} className="rounded-lg bg-raised px-2 py-1.5">
                <span className="text-muted">{i + 1}.</span> {word}
              </li>
            ))}
          </ol>
          <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-5" />
            I wrote the 12 words down. Anyone who has them can take the money.
          </label>
        </div>
      ) : (
        <label className="text-sm font-medium">
          Recovery phrase or private key
          <textarea value={secret} onChange={(e) => setSecret(e.target.value)} rows={3} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder="12 or 24 words, or a private key" className={`${INPUT} py-3 font-mono`} />
        </label>
      )}

      <label className="text-sm font-medium">
        Wallet name
        <input value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} className={INPUT} />
      </label>

      {vault !== "open" && (
        <label className="text-sm font-medium">
          {vault === "none" ? "Choose a password (at least 8 characters)" : "Your Zolvy password"}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={vault === "none" ? "new-password" : "current-password"} className={INPUT} />
        </label>
      )}
      {vault === "none" && (
        <label className="text-sm font-medium">
          Repeat the password
          <input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" className={INPUT} />
        </label>
      )}

      {error && <p role="alert" className="text-sm text-down">{error}</p>}
      <button type="submit" disabled={busy || (mode === "create" && !saved)} className={`${BTN} flex items-center justify-center gap-2 bg-brand text-white disabled:opacity-50`}>
        {busy && <span className="spinner" />}
        {busy ? "Saving wallet" : mode === "create" ? "Save new wallet" : "Import wallet"}
      </button>
    </form>
  );
}

type Holding = { address: string; symbol: string; name: string; image: string | null; amount: number; price: number | null; value: number | null };
type Portfolio = { total: number; holdings: Holding[]; hidden: number };
type Load<T> = { status: "loading" } | { status: "ok"; data: T } | { status: "error"; retry: () => void };
const TABS = ["Tokens", "Profit", "Deposit", "Send", "History"] as const;

/**
 * One read for a part of the wallet. It keeps trying by itself, so "error" here means "not yet" and carries the way to ask now.
 * Raising the nonce reads again, and what is on screen stays until the new answer is in.
 */
function useLoad<T>(url: string, nonce = 0): Load<T> {
  const { data, failed, retry } = useSteadyLoad<T>(url);
  useEffect(() => {
    if (nonce > 0) retry();
  }, [nonce, retry]);
  if (data) return { status: "ok", data };
  return failed >= 2 ? { status: "error", retry } : { status: "loading" };
}

function WalletDetail({ entry }: { entry: Entry }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Tokens");
  const [nonce, setNonce] = useState(0);
  const portfolio = useLoad<Portfolio>(`/api/portfolio?address=${entry.address}`, nonce);

  return (
    <section id="balance" aria-labelledby="detail-title" className="rounded-card bg-card p-5">
      <h2 id="detail-title" className="text-sm font-medium text-muted">{entry.name} is worth</h2>
      {portfolio.status === "loading" && <div className="skeleton mt-2 h-10 w-44" aria-label="Loading balance" />}
      {portfolio.status === "ok" && <p className="mt-1 font-display text-[40px] leading-none font-bold tracking-tight">{usd(portfolio.data.total)}</p>}
      {portfolio.status === "error" && (
        <StillTrying retry={portfolio.retry} className="mt-2 text-muted">The balance is slow to arrive.</StillTrying>
      )}

      <div role="tablist" aria-label="Wallet sections" className="mt-4 grid grid-cols-5 gap-1 rounded-full bg-raised p-1">
        {TABS.map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={`press min-h-11 rounded-full text-[13px] font-semibold sm:text-sm ${tab === t ? "bg-card" : "text-muted"}`}>
            {t}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-4">
        {tab === "Tokens" && <Tokens portfolio={portfolio} />}
        {tab === "Deposit" && <Deposit address={entry.address} />}
        {tab === "Profit" && <Profit address={entry.address} />}
        {tab === "Send" && <Send entry={entry} holdings={portfolio.status === "ok" ? portfolio.data.holdings : []} onSent={() => setNonce((n) => n + 1)} />}
        {tab === "History" && <History address={entry.address} />}
      </div>
    </section>
  );
}

function Tokens({ portfolio }: { portfolio: Load<Portfolio> }) {
  if (portfolio.status === "loading") return <div className="skeleton h-40 w-full" aria-label="Loading tokens" />;
  if (portfolio.status === "error") return <div className="skeleton h-40 w-full" aria-label="Loading tokens" />;
  const { holdings, hidden, total } = portfolio.data;
  const slices = holdings.filter((h) => (h.value ?? 0) > 0).slice(0, 6);
  return (
    <>
      {total > 0 && slices.length > 1 && (
        <div className="mb-3">
          <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-raised">
            {slices.map((h, i) => (
              <i key={h.address} style={{ width: `${((h.value ?? 0) / total) * 100}%`, opacity: 1 - i * 0.15 }} className="h-full bg-brand" />
            ))}
          </div>
          <p className="mt-1 text-[13px] text-muted">
            {slices.slice(0, 3).map((h) => `${h.symbol} ${Math.round(((h.value ?? 0) / total) * 100)}%`).join(", ")}
          </p>
        </div>
      )}
      <ul>
        {holdings.map((h) => (
          <li key={h.address} className="border-b border-line last:border-b-0">
            <Link href={`/t/${h.address}`} className="flex items-center gap-3 py-3">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-raised font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {h.image ? <img src={h.image} alt="" width={40} height={40} className="size-10 object-cover" /> : h.symbol.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{h.symbol}</span>
                <span className="block truncate text-[13px] text-muted">{h.amount.toLocaleString("en-US", { maximumSignificantDigits: 6 })} {h.symbol}</span>
              </span>
              <span className="text-right">
                <span className="block font-semibold">{h.value != null ? usd(h.value) : "No price"}</span>
                <span className="block text-[13px] text-muted">{h.price != null ? `${usd(h.price)} each` : ""}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="pt-2 text-sm text-muted">{hidden} more tokens are not shown.</p>}
      <p className="pt-2 text-[13px] text-muted"><PoweredBy /></p>
    </>
  );
}

function Deposit({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const cells = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(address);
    qr.make();
    const size = qr.getModuleCount();
    let path = "";
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
    return { size, path };
  }, [address]);
  return (
    <div className="flex flex-col items-center text-center">
      <svg role="img" aria-label="QR code of your wallet address" viewBox={`-2 -2 ${cells.size + 4} ${cells.size + 4}`} className="w-full max-w-[240px] rounded-2xl bg-white">
        <path d={cells.path} fill="#14162b" />
      </svg>
      <p className="mt-3 font-mono text-sm break-all">{address}</p>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(address);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className={`${BTN} mt-3 w-full bg-raised`}
      >
        {copied ? "Copied" : "Copy address"}
      </button>
      <p className="mt-3 text-sm text-muted">Send only SOL and Solana tokens to this address. Coins from other networks will be lost.</p>
    </div>
  );
}

function Send({ entry, holdings, onSent }: { entry: Entry; holdings: Holding[]; onSent: () => void }) {
  const { signAndSend } = useWallet();
  const receipt = useTxReceipt();
  const [mint, setMint] = useState(SOL_MINT);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  /** True when the address typed is a token, a program or a token account: sending there loses the money. */
  const [blocked, setBlocked] = useState(false);
  const [step, setStep] = useState<{ name: "idle" | "sending" } | { name: "done"; signature: string; what: string } | { name: "error"; message: string }>({ name: "idle" });
  const assets = holdings.some((h) => h.address === SOL_MINT) ? holdings : [{ address: SOL_MINT, symbol: "SOL", name: "Solana", image: null, amount: 0, price: null, value: null }, ...holdings];
  const asset = assets.find((h) => h.address === mint) ?? assets[0];
  const dest = to.trim();
  const valid = isAddress(dest) && dest !== entry.address && dest !== asset.address && Number(amount) > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStep({ name: "sending" });
    try {
      const fresh = await fetch("/api/blockhash", { method: "POST" });
      const hash = (await fresh.json()) as { blockhash?: string; error?: string };
      if (!hash.blockhash) throw new Error(hash.error ?? "The Solana network did not answer. Try again.");
      let tx: Uint8Array;
      let decimals = 9;
      if (asset.address === SOL_MINT) {
        const lamports = toRawAmount(amount, 9);
        if (!lamports) throw new Error("Enter an amount above zero.");
        tx = buildSolTransfer(entry.address, dest, lamports, hash.blockhash);
      } else {
        const res = await fetch(`/api/token-account?owner=${entry.address}&mint=${asset.address}`);
        const info = (await res.json()) as { program?: string; decimals?: number; source?: string; raw?: string; error?: string };
        if (!res.ok || !info.program || !info.source || info.decimals === undefined || !info.raw) throw new Error(info.error ?? "The token details did not load.");
        const raw = toRawAmount(amount, info.decimals);
        if (!raw) throw new Error("Enter an amount above zero.");
        if (raw > BigInt(info.raw)) throw new Error(`This wallet holds less ${asset.symbol} than that.`);
        decimals = info.decimals;
        tx = buildTokenTransfer({ owner: entry.address, source: info.source, to: dest, mint: asset.address, tokenProgram: info.program, amount: raw, decimals: info.decimals, blockhash: hash.blockhash });
      }
      const signature = await signAndSend(tx, entry.id);
      const what = `${amount} ${asset.symbol}`;
      const toShort = `${dest.slice(0, 4)}...${dest.slice(-4)}`;
      const { outcome, answer } = await receipt.follow({
        kind: "send",
        doing: `Sending ${what}.`,
        done: `Sent ${what} to ${toShort}, checked against the Solana network.`,
        depositNote: `A new ${asset.symbol} account for the receiver, paid by this wallet. It belongs to the receiver.`,
        wallet: entry.name,
        owner: entry.address,
        signature,
        mints: [asset.address],
        lines: (a) => [
          { label: "You sent", value: movedAmount(a, asset.address, decimals, asset.symbol) ?? what },
          { label: "To", value: toShort },
        ],
      });
      if (outcome === "failed") throw new Error(`${answer?.reason ?? "Solana rejected the transfer."} Nothing was sent.`);
      setStep({ name: "done", signature, what });
      onSent();
    } catch (err) {
      const message = err instanceof Error && err.message.length < 160 ? err.message : "";
      setStep({ name: "error", message: message || "The wallet did not sign. Nothing was sent." });
    }
  }

  if (step.name === "done") {
    return (
      <div role="status">
        <p className="flex items-center gap-1.5 font-semibold text-up">
          <Check aria-hidden="true" className="size-4" strokeWidth={2.6} />
          Sent {step.what}, confirmed on Solana
        </p>
        <a className="mt-1 inline-block text-brand-text underline underline-offset-2" href={`https://solscan.io/tx/${step.signature}`} target="_blank" rel="noopener">
          View the transaction on Solscan
        </a>
        <button type="button" onClick={() => { setStep({ name: "idle" }); setAmount(""); }} className={`${BTN} mt-3 block w-full bg-raised`}>
          Send again
        </button>
        {receipt.view}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="text-sm font-medium">
        What to send
        <select value={asset.address} onChange={(e) => { setMint(e.target.value); setAmount(""); }} className={INPUT}>
          {assets.map((h) => (
            <option key={h.address} value={h.address}>
              {h.symbol} (you hold {h.amount.toLocaleString("en-US", { maximumSignificantDigits: 6 })})
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        To (Solana address)
        <input value={to} onChange={(e) => setTo(e.target.value)} spellCheck={false} autoCapitalize="off" autoComplete="off" placeholder="Paste the address" className={`${INPUT} font-mono`} />
      </label>
      <AddressBook value={to} own={entry.address} onPick={setTo} onKind={setBlocked} />
      {dest.length >= 32 && !isAddress(dest) && <p className="text-sm text-down">That does not look like a Solana address.</p>}
      {dest === entry.address && <p className="text-sm text-down">That is this wallet&apos;s own address.</p>}
      {dest === asset.address && asset.address !== SOL_MINT && <p className="text-sm text-down">That is the token&apos;s own address, not a wallet. Tokens sent there are lost.</p>}
      <label className="text-sm font-medium">
        Amount in {asset.symbol}
        <span className="mt-1 flex gap-2">
          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, "").slice(0, 20))} inputMode="decimal" placeholder="0.00" className="min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 text-base outline-none focus-visible:border-brand-text" />
          {asset.address !== SOL_MINT && asset.amount > 0 && (
            <button type="button" onClick={() => setAmount(String(asset.amount))} className="press min-h-12 shrink-0 rounded-full bg-raised px-4 text-sm font-semibold">
              All
            </button>
          )}
        </span>
      </label>
      {asset.price != null && Number(amount) > 0 && <p className="text-sm text-muted">About {usd(Number(amount) * asset.price)}.</p>}
      <p className="text-sm text-muted">
        Sending is final. Check the first and last 4 characters of the address.
        {asset.address !== SOL_MINT ? " If the receiver has never held this token, a small one-off account deposit (under 0.001 SOL) is added." : ""}
      </p>
      {step.name === "error" && <p role="alert" className="text-sm text-down">{step.message}</p>}
      <button type="submit" disabled={!valid || blocked || step.name === "sending"} className={`${BTN} flex items-center justify-center gap-2 bg-brand text-white disabled:opacity-50`}>
        {step.name === "sending" && <span className="spinner" />}
        {step.name === "sending" ? "Sending and confirming" : `Send ${asset.symbol}`}
      </button>
      {receipt.view}
    </form>
  );
}

type HistoryItem = { signature: string; time: number | null; ok: boolean; swap: { side: "buy" | "sell"; token: string; symbol: string; usd: number | null } | null };

function History({ address }: { address: string }) {
  const history = useLoad<{ items: HistoryItem[] }>(`/api/history?address=${address}`);
  const [shown, setShown] = useState(12);
  if (history.status === "loading") return <div className="skeleton h-40 w-full" aria-label="Loading history" />;
  if (history.status === "error") return <StillTrying retry={history.retry} className="text-muted">History is slow to arrive.</StillTrying>;
  if (history.data.items.length === 0) return <p className="text-muted">No transactions yet. Your swaps, sends and deposits will show up here.</p>;
  const items = history.data.items;
  return (
    <>
      <ul>
        {items.slice(0, shown).map((item) => (
          <li key={item.signature} className="border-b border-line last:border-b-0">
            <a href={`https://solscan.io/tx/${item.signature}`} target="_blank" rel="noopener" className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                {item.swap ? (
                  <span className="block truncate">
                    <span className={`font-semibold ${item.swap.side === "buy" ? "text-up" : "text-down"}`}>{item.swap.side === "buy" ? "Bought" : "Sold"}</span>{" "}
                    <span className="font-semibold">{item.swap.symbol}</span> for {usd(item.swap.usd)}
                  </span>
                ) : (
                  <span className="block truncate font-semibold">Transfer or other transaction</span>
                )}
                <span className="block font-mono text-[12px] text-muted">{shortAddress(item.signature)}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className={`flex items-center justify-end gap-1 ${item.ok ? "text-up" : "text-down"}`}>
                  {item.ok ? <Check aria-hidden="true" className="size-4" /> : <X aria-hidden="true" className="size-4" />}
                  {item.ok ? "Went through" : "Failed"}
                </span>
                <span className="block text-[12px] text-muted">{item.time ? new Date(item.time * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "Time unknown"}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {items.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + 12)} className="flex min-h-12 w-full items-center justify-center border-t border-line font-semibold text-brand-text">
          More ({items.length - shown} left)
        </button>
      )}
      <p className="pt-2 text-[13px] text-muted">The last 30 transactions. Swaps are named and priced from CoinGecko wallet data. Tap one for every detail on Solscan.</p>
    </>
  );
}

const moneySigned = (v: number) => `${v >= 0 ? "+" : "−"}${usd(Math.abs(v))}`;
const moneyTone = (v: number | null) => (v == null || v === 0 ? "text-muted" : v > 0 ? "text-up" : "text-down");

/** Profit and loss per token for one wallet. */
function Profit({ address }: { address: string }) {
  const load = useLoad<{ report: WalletReport }>(`/api/wallet-report?address=${address}`);
  if (load.status === "loading") return <div className="skeleton h-48 w-full" aria-label="Loading profit" />;
  if (load.status === "error") return <StillTrying retry={load.retry} className="text-muted">Profit data is slow to arrive.</StillTrying>;
  const r = load.data.report;
  if (r.empty || r.tokens.length === 0) return <p className="text-muted">CoinGecko has no trading record for this wallet yet. Profit per token shows up after its first swaps are indexed.</p>;
  return (
    <>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-raised p-3">
          <dt className="text-[13px] text-muted">Realised profit</dt>
          <dd className={`font-semibold ${moneyTone(r.realizedUsd)}`}>{r.realizedUsd != null ? moneySigned(r.realizedUsd) : "No data"}</dd>
        </div>
        <div className="rounded-xl bg-raised p-3">
          <dt className="text-[13px] text-muted">Open profit</dt>
          <dd className={`font-semibold ${moneyTone(r.unrealizedUsd)}`}>{r.unrealizedUsd != null ? moneySigned(r.unrealizedUsd) : "No data"}</dd>
        </div>
      </dl>
      {r.doubled.length > 0 && (
        <div className="mt-2 rounded-xl bg-raised p-3 text-sm">
          <p className="font-semibold text-up">{r.doubled.length === 1 ? "One holding is" : `${r.doubled.length} holdings are`} worth twice what you paid, or more</p>
          <ul className="mt-1">
            {r.doubled.map((d) => (
              <li key={d.address}>
                <Link href={`/t/${d.address}#swap`} className="flex min-h-10 items-center justify-between gap-3">
                  <span className="font-semibold">{d.symbol}</span>
                  <span className="text-muted">
                    {usd(d.valueUsd)} now, <span className="font-semibold text-up">{d.multiple.toFixed(1)}x</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[13px] text-muted">A profit is only yours once you sell. This is a reminder, not advice to sell.</p>
        </div>
      )}
      <ul className="mt-2">
        {r.tokens.map((t) => (
          <li key={t.address} className="border-b border-line last:border-b-0">
            <Link href={`/t/${t.address}`} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{t.symbol}</span>
                <span className="block truncate text-[12px] text-muted">
                  Bought {t.boughtUsd != null ? usd(t.boughtUsd) : "not known"}, sold {t.soldUsd != null ? usd(t.soldUsd) : "not known"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className={`block font-semibold ${moneyTone(t.realizedUsd)}`}>{moneySigned(t.realizedUsd)} realised</span>
                {t.unrealizedUsd != null && <span className={`block text-[12px] ${moneyTone(t.unrealizedUsd)}`}>{moneySigned(t.unrealizedUsd)} open</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="pt-2 text-[13px] text-muted">Realised is locked in by selling. Open is what selling now would add. <PoweredBy /></p>
    </>
  );
}

/** Every wallet's value added up. */
function AllWallets({ entries }: { entries: Entry[] }) {
  const key = entries.map((e) => e.address).join(",");
  const [state, setState] = useState<{ key: string; values: Record<string, number | null>; misses: number } | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      key.split(",").map((address) =>
        getJson(`/api/portfolio?address=${address}`)
          .then((json: { total: number }) => [address, json.total] as const)
          .catch(() => [address, null] as const),
      ),
    ).then((pairs) => {
      if (cancelled) return;
      // A wallet that came back keeps its value when a later round misses it.
      setState((prev) => {
        const before = prev && prev.key === key ? prev.values : {};
        const values = Object.fromEntries(pairs.map(([a, v]) => [a, v ?? before[a] ?? null]));
        const missing = Object.values(values).some((v) => v === null);
        return { key, values, misses: missing ? (prev && prev.key === key ? prev.misses : 0) + 1 : 0 };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [key, round]);
  const values = state && state.key === key ? state.values : null;
  const total = values ? Object.values(values).reduce<number>((sum, v) => sum + (v ?? 0), 0) : null;
  const missing = values ? Object.values(values).filter((v) => v === null).length : 0;
  const again = useCallback(() => setRound((n) => n + 1), []);
  // A wallet that did not come back is asked for again by itself.
  useRetryWhileFailed(missing > 0, state && state.key === key ? state.misses : 0, again);
  return (
    <section id="all-wallets" aria-labelledby="all-title" className="mb-4 rounded-card bg-card p-5">
      <h2 id="all-title" className="text-sm font-medium text-muted">All {entries.length} wallets together</h2>
      {total == null ? <div className="skeleton mt-2 h-10 w-44" aria-label="Adding up your wallets" /> : <p className="mt-1 font-display text-[36px] leading-none font-bold tracking-tight">{usd(total)}</p>}
      {missing > 0 && (
        <p role="status" className="mt-1 flex items-center gap-2 text-sm text-caution">
          <span aria-hidden="true" className="spinner" />
          {missing} wallet{missing === 1 ? " is" : "s are"} slow to arrive and count as zero for now. Trying again by itself.
        </p>
      )}
      {values && total != null && total > 0 && (
        <div aria-hidden="true" className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-raised">
          {entries.map((e, i) => (
            <i key={e.id} className="grow-x h-full bg-brand" style={{ width: `${((values[e.address] ?? 0) / total) * 100}%`, opacity: 1 - (i % 5) * 0.17 }} />
          ))}
        </div>
      )}
      <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
        {entries.map((e) => (
          <li key={e.id} className="flex min-h-10 items-center gap-2 text-sm">
            <WalletAvatar address={e.address} size={22} />
            <span className="min-w-0 flex-1 truncate">{e.name}</span>
            <span className="font-semibold">{values ? (values[e.address] != null ? usd(values[e.address]) : "Did not load") : "..."}</span>
          </li>
        ))}
      </ul>
      <p className="pt-1 text-[13px] text-muted">
        <PoweredBy /> For profit across wallets see the{" "}
        <Link href="/pnl" className="font-semibold text-brand-text underline underline-offset-2">PnL calendar</Link>.
      </p>
    </section>
  );
}

/** Shows a saved wallet's private key after the password is entered again. */
function ShowKey({ entry }: { entry: Entry }) {
  const { reveal } = useWallet();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const close = () => {
    setOpen(false);
    setSecret(null);
    setPassword("");
    setError(null);
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="ml-8 min-h-9 text-[13px] font-semibold text-brand-text underline underline-offset-2">
        Show private key
      </button>
    );
  }
  return (
    <div className="mt-2 rounded-2xl bg-raised p-3 text-sm">
      {secret ? (
        <>
          <p className="font-semibold text-caution">! Anyone who sees this key can take everything in the wallet.</p>
          <p className="mt-2 rounded-lg bg-canvas p-2 font-mono text-[13px] break-all">{secret}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(secret).catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="press min-h-11 flex-1 rounded-full bg-card font-semibold"
            >
              {copied ? "Copied" : "Copy key"}
            </button>
            <button type="button" onClick={close} className="press min-h-11 flex-1 rounded-full bg-card font-semibold">
              Hide
            </button>
          </div>
          <p className="mt-2 text-[13px] text-muted">Paste it into Phantom or Solflare under &quot;Import private key&quot; to use this wallet there.</p>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              setSecret(await reveal(entry.id, password));
            } catch (err) {
              setError(err instanceof Error ? err.message : "That password is not right.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="font-medium">
            Enter your Zolvy password to show the key of {entry.name}
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className={INPUT} />
          </label>
          {error && <p role="alert" className="mt-2 text-down">{error}</p>}
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={busy || !password} className="press flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white disabled:opacity-50">
              {busy && <span className="spinner" />}
              {busy ? "Checking" : "Show key"}
            </button>
            <button type="button" onClick={close} className="press min-h-11 flex-1 rounded-full bg-card font-semibold">
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function ChangePassword() {
  const { changePassword } = useWallet();
  const [open, setOpen] = useState(false);
  const [old, setOld] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  if (!open) {
    return (
      <>
        <button type="button" onClick={() => { setOpen(true); setNote(null); }} className="flex min-h-11 items-center font-semibold text-brand-text">
          Change your Zolvy password
        </button>
        {note?.ok && <p role="status" className="text-sm text-up">{note.text}</p>}
      </>
    );
  }
  return (
    <form
      className="mt-2 flex flex-col gap-2 rounded-2xl bg-raised p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (next.length < 8) return setNote({ ok: false, text: "Use a new password of at least 8 characters." });
        if (next !== repeat) return setNote({ ok: false, text: "The two new passwords do not match." });
        setBusy(true);
        setNote(null);
        try {
          await changePassword(old, next);
          setOld("");
          setNext("");
          setRepeat("");
          setOpen(false);
          setNote({ ok: true, text: "Password changed. Every saved wallet now uses the new one." });
        } catch (err) {
          setNote({ ok: false, text: err instanceof Error ? err.message : "The password was not changed." });
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="text-sm font-medium">
        Current password
        <input type="password" value={old} onChange={(e) => setOld(e.target.value)} autoComplete="current-password" className={INPUT} />
      </label>
      <label className="text-sm font-medium">
        New password (at least 8 characters)
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" className={INPUT} />
      </label>
      <label className="text-sm font-medium">
        Repeat the new password
        <input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" className={INPUT} />
      </label>
      {note && !note.ok && <p role="alert" className="text-sm text-down">{note.text}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !old || !next} className="press flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white disabled:opacity-50">
          {busy && <span className="spinner" />}
          {busy ? "Changing" : "Change password"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="press min-h-11 flex-1 rounded-full bg-card font-semibold">
          Cancel
        </button>
      </div>
    </form>
  );
}
