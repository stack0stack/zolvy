"use client";

import { useCallback, useEffect } from "react";
import { CURRENCIES, isCurrency, money, moneyPrice, type CurrencyCode } from "@/lib/pay";
import { useStoredText } from "@/lib/store";
import { useLoad } from "./use-load";

type Rates = { rates: Partial<Record<CurrencyCode, number>> };

/**
 * The reader's own money for pages that sum things up (digest, tax). Dollars by default; any other choice is kept on
 * this device and converted at CoinGecko's live rate.
 */
export function useLocalMoney() {
  const [saved, save] = useStoredText("zolvy:money");
  const cur: CurrencyCode = isCurrency(saved) ? saved : "USD";
  const rates = useLoad<Rates>(cur === "USD" ? null : "/api/pay/rates", 120_000);
  const per = cur === "USD" ? 1 : rates.data?.rates[cur] && rates.data.rates.USD ? rates.data.rates[cur]! / rates.data.rates.USD! : null;
  const setCur = useCallback((c: CurrencyCode) => save(c), [save]);
  // An amount of money (worth, profit, a buy), not a token price: whole cents, the minus sign in front ("-$0.20"),
  // and a loss too small to show as a cent reads as zero instead of "-$0.00".
  const fmt = useCallback(
    (value: number | null | undefined) => {
      if (value == null || !Number.isFinite(value)) return "No price";
      const code = cur === "USD" || per == null ? "USD" : cur;
      const amount = code === "USD" ? value : value * per!;
      const text = money(amount, code);
      return /[1-9]/.test(text) ? text : money(0, code);
    },
    [cur, per],
  );
  return { cur, setCur, fmt, per, ready: per != null };
}

/**
 * Puts the reader's money on the page's root element, where the Zolvy Check extension reads it, so its prices and alerts
 * use the same money. Mounted once in the layout.
 */
export function MoneySync() {
  const [saved] = useStoredText("zolvy:money");
  useEffect(() => {
    const html = document.documentElement;
    if (isCurrency(saved)) html.dataset.zolvyMoney = saved;
    else delete html.dataset.zolvyMoney;
  }, [saved]);
  return null;
}

/** A token price again in the reader's money, under the dollar price, when their money is not dollars. */
export function LocalPrice({ usd: price, className = "" }: { usd: number | null; className?: string }) {
  const { cur, per } = useLocalMoney();
  if (cur === "USD" || per == null || price == null) return null;
  return <p className={`text-sm text-muted tabular-nums ${className}`}>About {moneyPrice(price * per, cur)}</p>;
}

/** The Settings card for the reader's money. It takes effect at once, like a switch. */
export function YourMoneySetting() {
  const { cur, setCur, per } = useLocalMoney();
  return (
    <section aria-labelledby="money-title" className="mb-4 rounded-card bg-card p-5">
      <h2 id="money-title" className="font-semibold">Your money</h2>
      <p className="mt-1 text-sm text-muted">
        Your wallet on Home, your week, the tax report, the savings plan and the converter show amounts in this money. Prices on the boards stay in dollars.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <MoneySelect cur={cur} onChange={setCur} />
        {cur !== "USD" && <span className="text-sm text-muted tabular-nums">{per ? `1 US dollar = ${money(per, cur)} today, CoinGecko` : "Loading the rate."}</span>}
      </div>
    </section>
  );
}

export function MoneySelect({ cur, onChange, className = "" }: { cur: CurrencyCode; onChange: (c: CurrencyCode) => void; className?: string }) {
  return (
    <label className={`flex items-center gap-2 text-sm font-semibold ${className}`}>
      Show in
      <select value={cur} onChange={(e) => onChange(e.target.value as CurrencyCode)} className="min-h-11 rounded-full border border-line bg-card px-3 text-base">
        {[...CURRENCIES].sort((a, b) => (a.code === "USD" ? -1 : b.code === "USD" ? 1 : 0)).map((c) => (
          <option key={c.code} value={c.code}>
            {c.code}
          </option>
        ))}
      </select>
    </label>
  );
}
