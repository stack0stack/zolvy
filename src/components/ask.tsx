"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { ArrowUp, Check, Sparkles, Square, Wallet, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { Card, QuoteCardData, TokenCardData, WalletCardData } from "@/lib/agent/tools";
import { percent, shortAddress, usd, usdCompact } from "@/lib/format";
import { useSettings } from "@/lib/settings";
import { PoweredBy } from "./powered-by";
import { WalletAvatar } from "./wallet-avatar";
import { useFitPlaceholder } from "./fit-placeholder";
import { useWallet } from "./wallet-provider";
import { WatchButton } from "./watchlist";
import { LEVEL_STATUS, Mark } from "./risk";

type Step = { id: string; text: string; state: "working" | "done" | "failed" };
type Reply = { steps: Step[]; cards: Card[]; text: string; error: string | null; status: "working" | "done" | "stopped" | "failed"; model: string | null };
type Item = { id: number; question: string; reply: Reply };

const TONE = { clear: "text-up", slow: "text-caution", walk: "text-down" } as const;

/** Bold text inside a line: **like this**. Everything else is shown as plain text. */
function inline(line: string) {
  return line.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>));
}

/** The answer as paragraphs and lists. The model is asked for exactly that shape. */
function AnswerText({ text }: { text: string }) {
  const blocks: { kind: "p" | "ul"; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    // The model may start a list line with a dash, a star or a bullet; the line is shown without it.
    const bullet = /^[-*\u2022]\s+/.test(line);
    const clean = line.replace(/^[-*\u2022]\s+/, "").replace(/^#+\s*/, "");
    const last = blocks[blocks.length - 1];
    if (bullet && last?.kind === "ul") last.lines.push(clean);
    else blocks.push({ kind: bullet ? "ul" : "p", lines: [clean] });
  }
  return (
    <div className="space-y-2 text-[15px] leading-relaxed">
      {blocks.map((b, i) =>
        b.kind === "ul" ? (
          <ul key={i} className="space-y-1 pl-1">
            {b.lines.map((l, j) => (
              <li key={j} className="flex gap-2">
                <span aria-hidden="true" className="mt-[9px] size-1.5 shrink-0 rounded-full bg-muted" />
                <span>{inline(l)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>{inline(b.lines[0])}</p>
        ),
      )}
    </div>
  );
}

function TokenAnswer({ card, buyUsd }: { card: TokenCardData; buyUsd: number }) {
  const v = card.verdict;
  return (
    <div className="anim-in rounded-xl border border-line p-3">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-raised font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {card.image ? <img src={card.image} alt="" width={40} height={40} className="size-10 object-cover" /> : card.symbol.slice(0, 1)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{card.symbol}</span>
          <span className="block truncate text-[13px] text-muted">{card.name}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-bold ${TONE[v.level]}`}>
            <Mark status={LEVEL_STATUS[v.level]} /> {v.label}
          </span>
          <span className="block text-[12px] text-muted">Risk {v.score} of 100</span>
        </span>
      </div>
      {/* On a phone the price has a row of its own, so a long one ($0.000001816) is shown whole. */}
      <dl className="mt-2 grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-3">
        <div className="col-span-2 min-w-0 rounded-lg bg-raised px-2 py-1.5 sm:col-span-1">
          <dt className="text-muted">Price</dt>
          <dd className="font-semibold [overflow-wrap:anywhere]">{usd(card.price)}</dd>
        </div>
        <div className="min-w-0 rounded-lg bg-raised px-2 py-1.5">
          <dt className="text-muted">24 hours</dt>
          <dd className={`truncate font-semibold ${(card.change24h ?? 0) > 0 ? "text-up" : (card.change24h ?? 0) < 0 ? "text-down" : ""}`}>{percent(card.change24h)}</dd>
        </div>
        <div className="min-w-0 rounded-lg bg-raised px-2 py-1.5">
          <dt className="text-muted">Selling again</dt>
          <dd className="truncate font-semibold">{card.exit ?? "No data"}</dd>
        </div>
      </dl>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link href={`/t/${card.address}`} className="press flex min-h-11 flex-1 items-center justify-center rounded-full bg-brand px-4 text-sm font-semibold whitespace-nowrap text-white">
          Open the full check
        </Link>
        <WatchButton token={{ address: card.address, symbol: card.symbol, name: card.name, image: card.image }} />
        <Link href={`/t/${card.address}?usd=${buyUsd}#swap`} className="press flex min-h-11 items-center justify-center rounded-full bg-raised px-4 text-sm font-semibold whitespace-nowrap">
          Buy
        </Link>
      </div>
    </div>
  );
}

function WalletAnswer({ card }: { card: WalletCardData }) {
  const signed = (v: number | null) => (v == null ? "No data" : `${v >= 0 ? "+" : "-"}${usdCompact(Math.abs(v))}`);
  const tone = (v: number | null) => (v == null || v === 0 ? "" : v > 0 ? "text-up" : "text-down");
  return (
    <div className="anim-in rounded-xl border border-line p-3">
      <div className="flex items-center gap-3">
        <WalletAvatar address={card.address} size={36} />
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-sm">{shortAddress(card.address)}</span>
          <span className="block text-[13px] text-muted">Worth {usd(card.valueUsd)}</span>
        </span>
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-[13px]">
        <div className="min-w-0 rounded-lg bg-raised px-2 py-1.5">
          <dt className="text-muted">Last 7 days</dt>
          <dd className={`truncate font-semibold ${tone(card.weekUsd)}`}>{signed(card.weekUsd)}</dd>
        </div>
        <div className="min-w-0 rounded-lg bg-raised px-2 py-1.5">
          <dt className="text-muted">Realised</dt>
          <dd className={`truncate font-semibold ${tone(card.realizedUsd)}`}>{signed(card.realizedUsd)}</dd>
        </div>
        <div className="min-w-0 rounded-lg bg-raised px-2 py-1.5">
          <dt className="text-muted">Open</dt>
          <dd className={`truncate font-semibold ${tone(card.unrealizedUsd)}`}>{signed(card.unrealizedUsd)}</dd>
        </div>
      </dl>
      <Link href={`/w/${card.address}`} className="press mt-2 flex min-h-11 items-center justify-center rounded-full bg-raised text-sm font-semibold">
        Open the wallet
      </Link>
    </div>
  );
}

function QuoteAnswer({ card }: { card: QuoteCardData }) {
  return (
    <div className="anim-in flex flex-wrap items-center gap-3 rounded-xl bg-raised p-3">
      <p className="min-w-[180px] flex-1 text-sm">
        <span className="block font-semibold">
          {usd(card.usd)} buys about {card.tokens.toLocaleString("en-US", { maximumSignificantDigits: 6 })} {card.symbol}
        </span>
        <span className="block text-[13px] text-muted">{card.impactPct == null ? "Quote by Jupiter." : `Your buy would move the price by ${card.impactPct.toFixed(2)}%. Quote by Jupiter.`}</span>
      </p>
      <Link href={`/t/${card.address}?usd=${card.usd}#swap`} className="press flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white">
        Buy on its page
      </Link>
    </div>
  );
}

function Cards({ cards, buyUsd }: { cards: Card[]; buyUsd: number }) {
  // One card per token, wallet and quote, however many times the agent looked them up.
  const seen = new Set<string>();
  const unique = cards.filter((c) => {
    const key = `${c.kind}:${c.address}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (unique.length === 0) return null;
  return (
    <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
      {unique.map((c) => (c.kind === "token" ? <TokenAnswer key={`t${c.address}`} card={c} buyUsd={buyUsd} /> : c.kind === "wallet" ? <WalletAnswer key={`w${c.address}`} card={c} /> : <QuoteAnswer key={`q${c.address}`} card={c} />))}
    </div>
  );
}

function Steps({ steps }: { steps: Step[] }) {
  if (steps.length === 0) return null;
  return (
    <ol className="mb-3 space-y-1.5 text-sm">
      {steps.map((s) => (
        <li key={s.id} className="anim-in flex items-center gap-2 text-muted">
          {s.state === "working" ? <span aria-hidden="true" className="spinner" /> : s.state === "done" ? <Check aria-hidden="true" className="size-4 text-up" /> : <X aria-hidden="true" className="size-4 text-caution" />}
          <span className={s.state === "working" ? "text-text" : ""}>{s.text}</span>
        </li>
      ))}
    </ol>
  );
}

const PLACEHOLDERS = ["Ask about a token, your wallet or the market", "Ask about a token or a wallet", "Ask a question"] as const;

const EXAMPLES = [
  { text: "Is this token safe to buy? ", fill: true },
  { text: "What is trending on Solana that passes the checks?" },
  { text: "How did my wallet do this week?", wallet: true },
  { text: "How much BONK do I get for $20?" },
  { text: "How much SOL is 50 euros?" },
  { text: "How is the crypto market today?" },
];

/** Ask Zolvy: questions in the reader's own words, answered from Zolvy's checks and CoinGecko data. */
export function Ask() {
  const params = useSearchParams();
  const { active } = useWallet();
  const { buyUsd } = useSettings();
  const [items, setItems] = useState<Item[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const stopper = useRef<AbortController | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const hint = useFitPlaceholder(box, PLACEHOLDERS);

  const patch = useCallback((id: number, change: (r: Reply) => Reply) => setItems((all) => all.map((it) => (it.id === id ? { ...it, reply: change(it.reply) } : it))), []);

  const send = useCallback(
    async (question: string, before: Item[]) => {
      const q = question.trim().slice(0, 600);
      if (!q || busy) return;
      const id = Date.now();
      const turns = [...before.filter((it) => it.reply.status === "done").slice(-3).flatMap((it) => [{ role: "user", content: it.question }, { role: "assistant", content: it.reply.text }]), { role: "user", content: q }];
      setItems([...before, { id, question: q, reply: { steps: [], cards: [], text: "", error: null, status: "working", model: null } }]);
      setText("");
      setBusy(true);
      const control = new AbortController();
      stopper.current = control;
      try {
        const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ turns, wallet: active?.address ?? null }), signal: control.signal });
        if (!res.ok || !res.body) {
          const json = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(json?.error ?? "The answer did not come through. Try again.");
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            const e = JSON.parse(line) as
              | { type: "step"; id: string; text: string }
              | { type: "step-done"; id: string; ok: boolean }
              | { type: "cards"; cards: Card[] }
              | { type: "answer"; text: string; model: string }
              | { type: "error"; text: string };
            if (e.type === "step") patch(id, (r) => ({ ...r, steps: [...r.steps, { id: e.id, text: e.text, state: "working" }] }));
            else if (e.type === "step-done") patch(id, (r) => ({ ...r, steps: r.steps.map((s) => (s.id === e.id ? { ...s, state: e.ok ? "done" : "failed" } : s)) }));
            else if (e.type === "cards") patch(id, (r) => ({ ...r, cards: [...r.cards, ...e.cards] }));
            else if (e.type === "answer") patch(id, (r) => ({ ...r, text: e.text, model: e.model, status: "done" }));
            else patch(id, (r) => ({ ...r, error: e.text, status: "failed" }));
          }
        }
        patch(id, (r) => (r.status === "working" ? { ...r, status: "failed", error: "The answer stopped halfway. Try again." } : r));
      } catch (error) {
        if (control.signal.aborted) patch(id, (r) => ({ ...r, status: "stopped", steps: r.steps.map((s) => (s.state === "working" ? { ...s, state: "failed" } : s)) }));
        else patch(id, (r) => ({ ...r, status: "failed", error: error instanceof Error ? error.message : "The answer did not come through. Try again." }));
      } finally {
        setBusy(false);
        stopper.current = null;
      }
    },
    [busy, active, patch],
  );

  // A question handed over in the address (from a token page or Home) is asked once, on arrival.
  useEffect(() => {
    const q = params.get("q");
    if (!q || started.current) return;
    started.current = true;
    void send(q, []);
  }, [params, send]);

  // The newest answer is scrolled into view as it grows. The marker under it carries a bottom margin as tall as the
  // question box and the tab bar, so the Buy button and the note under an answer land above them, not behind them.
  // Pictures in the cards load a moment later and push the end down, so the scroll runs once more after that.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
    const again = setTimeout(() => end.current?.scrollIntoView({ block: "end", behavior: "smooth" }), 400);
    return () => clearTimeout(again);
  }, [items]);

  // Safari cannot size a text box to its text (field-sizing), so there it grows here, up to the max height.
  useEffect(() => {
    const el = box.current;
    if (!el || CSS.supports("field-sizing", "content")) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const examples = EXAMPLES.filter((e) => !e.wallet || active);
  const last = items[items.length - 1];

  return (
    <div className="flex flex-col gap-4">
      {items.length === 0 && (
        <section aria-labelledby="try-title" className="rounded-card bg-card p-5">
          <h2 id="try-title" className="flex items-center gap-2 font-semibold">
            <Sparkles aria-hidden="true" className="size-[18px] text-brand-text" />
            Try one of these
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {examples.map((e) => (
              <li key={e.text}>
                <button
                  type="button"
                  onClick={() => {
                    if (e.fill) {
                      setText(e.text);
                      box.current?.focus();
                    } else void send(e.text, items);
                  }}
                  className="press min-h-11 rounded-full bg-raised px-4 text-left text-sm font-semibold"
                >
                  {e.fill ? `${e.text.trim()} (paste an address)` : e.text}
                </button>
              </li>
            ))}
          </ul>
          {!active && (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <Wallet aria-hidden="true" className="size-4 shrink-0" />
              <span>
                Add a wallet under <Link href="/profile" className="font-semibold text-brand-text underline underline-offset-2">Wallet</Link> and you can ask how it did this week.
              </span>
            </p>
          )}
        </section>
      )}

      <div role="log" aria-live="polite" aria-label="Questions and answers" className="flex flex-col gap-4">
        {items.map((it) => (
          <div key={it.id} className="flex flex-col gap-2">
            <p className="ml-auto max-w-[85%] rounded-card bg-raised px-4 py-2.5 text-[15px] break-words">{it.question}</p>
            <section aria-label="Answer" className="rounded-card bg-card p-4 sm:p-5">
              <Steps steps={it.reply.steps} />
              {it.reply.status === "working" && it.reply.steps.length === 0 && (
                <p role="status" className="flex items-center gap-2 text-sm text-muted">
                  <span aria-hidden="true" className="spinner" />
                  Reading your question
                </p>
              )}
              {it.reply.text && <AnswerText text={it.reply.text} />}
              <Cards cards={it.reply.cards} buyUsd={buyUsd} />
              {it.reply.status === "failed" && (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <p className="text-sm text-caution">{it.reply.error}</p>
                  {it === last && (
                    <button type="button" disabled={busy} onClick={() => void send(it.question, items.slice(0, -1))} className="press min-h-9 rounded-full bg-raised px-4 text-sm font-semibold disabled:opacity-50">
                      Try again
                    </button>
                  )}
                </div>
              )}
              {it.reply.status === "stopped" && <p className="mt-2 text-sm text-muted">Stopped.</p>}
              {it.reply.status === "done" && (
                <p className="mt-3 border-t border-line pt-2 text-[12px] text-muted">
                  Written by an AI model from Zolvy&apos;s checks and CoinGecko data. It can be wrong and it is not advice. <PoweredBy />
                </p>
              )}
            </section>
          </div>
        ))}
        <div ref={end} className="scroll-mb-[calc(150px+env(safe-area-inset-bottom))] lg:scroll-mb-24" />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(text, items);
        }}
        className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 flex items-end gap-2 rounded-card border border-line bg-card p-2 shadow-lg focus-within:border-brand-text lg:bottom-4"
      >
        <label htmlFor="ask-box" className="sr-only">Your question</label>
        <textarea
          id="ask-box"
          ref={box}
          value={text}
          rows={1}
          maxLength={600}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(text, items);
            }
          }}
          placeholder={hint}
          className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base outline-none [field-sizing:content]"
        />
        {busy ? (
          <button type="button" onClick={() => stopper.current?.abort()} aria-label="Stop the answer" className="press grid size-11 shrink-0 place-items-center rounded-full bg-raised">
            <Square aria-hidden="true" className="size-4" />
          </button>
        ) : (
          <button type="submit" disabled={!text.trim()} aria-label="Send" className="press grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white disabled:opacity-40">
            <ArrowUp aria-hidden="true" className="size-5" />
          </button>
        )}
      </form>
    </div>
  );
}
