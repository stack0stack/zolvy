"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { Star } from "lucide-react";
import type { NewsItem } from "@/lib/onchain";
import { useWatchlist } from "./watchlist";

/** Stories that mention a token on the reader's watchlist, lifted above the rest. Matched on whole words in the headline. */
export function YourNews({ items }: { items: NewsItem[] }) {
  const { list } = useWatchlist();
  if (list.length === 0) return null;
  const words = list.flatMap((t) => [t.symbol, t.name]).filter((w): w is string => typeof w === "string" && w.trim().length >= 3).map((w) => w.trim().toLowerCase());
  const hits = items
    .map((item) => {
      const title = ` ${item.title.toLowerCase().replace(/[^a-z0-9$]+/g, " ")} `;
      const word = words.find((w) => title.includes(` ${w} `) || title.includes(` $${w} `));
      return word ? { item, word } : null;
    })
    .filter((h): h is { item: NewsItem; word: string } => h !== null)
    .slice(0, 6);
  return (
    <section aria-labelledby="yours-title" className="mb-4 rounded-card bg-card px-4 py-3">
      <h2 id="yours-title" className="flex items-center gap-2 font-semibold">
        <Star aria-hidden="true" className="size-[18px] text-caution" />
        About tokens you watch
      </h2>
      {hits.length === 0 ? (
        <p className="py-2 text-sm text-muted">No headline mentions one of the {list.length} tokens on your watchlist right now.</p>
      ) : (
        <ul>
          {hits.map(({ item, word }) => (
            <li key={item.url} className="border-b border-line last:border-b-0">
              <a href={item.url} target="_blank" rel="noopener" className="block py-3">
                <span className="block font-semibold">{item.title}</span>
                <span className="mt-0.5 block text-[13px] text-muted">
                  Mentions <span className="font-semibold uppercase text-text">{word}</span>; {item.source}, {item.postedAt.slice(0, 10)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
