"use client";

import { useEffect, useState } from "react";
import { keyOf, rank } from "@/lib/match";
import type { Suggestion } from "@/lib/markets";
import { getJson } from "@/lib/get-json";

/** Answers already fetched in this visit, by what was typed. An empty key holds the trending list. */
const answers = new Map<string, Suggestion[]>();
/** The starter list: the biggest coins and the busiest Solana tokens, fetched once and matched on every key press. */
let starter: Suggestion[] | null = null;
let starterAsked = false;

const matches = (query: string) => (s: Suggestion) => s.symbol.toLowerCase().includes(query) || s.name.toLowerCase().includes(query);

/** While a new answer is on its way, the closest earlier answer is narrowed down so the list never goes blank. */
function earlier(query: string): Suggestion[] {
  for (let cut = query.length - 1; cut >= 1; cut--) {
    const found = answers.get(query.slice(0, cut));
    if (found) return found.filter(matches(query));
  }
  return [];
}

export type Suggestions = { rows: Suggestion[]; waiting: boolean; failed: boolean };

/**
 * Matches for what was typed. The starter list answers at once, with no request. The full search
 * follows a moment later and its rows are merged in, so the first letter already shows a list.
 */
export function useSuggestions(text: string, active: boolean): Suggestions {
  const query = text.trim().toLowerCase().slice(0, 40);
  const [, setLoaded] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!active || starterAsked) return;
    starterAsked = true;
    getJson("/api/suggest?index=1")
      .then((json: { results: Suggestion[] }) => {
        starter = json.results;
        setLoaded((n) => n + 1);
      })
      .catch(() => {
        starterAsked = false;
      });
  }, [active]);

  useEffect(() => {
    if (!active || answers.has(query)) return;
    let cancelled = false;
    const timer = setTimeout(
      () => {
        getJson(`/api/suggest?q=${encodeURIComponent(query)}`)
          .then((json: { results: Suggestion[] }) => {
            answers.set(query, json.results);
            if (!cancelled) setLoaded((n) => n + 1);
          })
          .catch(() => {
            if (!cancelled) setFailed(query);
          });
      },
      query ? 120 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, query]);

  const exact = answers.get(query) ?? null;
  const waiting = exact === null && failed !== query;
  if (!query) return { rows: exact ?? [], waiting, failed: failed === query };
  const merged = new Map<string, Suggestion>();
  // Starter rows go in first: they carry a price, which the plain search rows for coins do not.
  for (const s of [...(starter ?? []).filter(matches(query)), ...(exact ?? earlier(query))]) if (!merged.has(keyOf(s))) merged.set(keyOf(s), s);
  return { rows: rank(query, [...merged.values()]), waiting, failed: failed === query };
}
