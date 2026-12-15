/**
 * "On this page" chips. Each one jumps to the section with that id. A chip marked full belongs to a section only the full view shows.
 * The row sticks right under the top bar, which is taller on an iPhone with a notch (--top-bar in globals.css).
 */
export function Toc({ items }: { items: { id: string; label: string; full?: boolean }[] }) {
  return (
    <nav aria-label="On this page" className="sticky top-(--top-bar) z-[5] -mx-4 mb-3 border-b border-line bg-canvas lg:-mx-6">
      {/* The row fades at its right edge so it is clear that it scrolls. The padding lets the last chip clear the fade. */}
      <ul className="fade-right flex gap-2 overflow-x-auto py-2 pr-14 pl-4 lg:pl-6">
        {items.map((item) => (
          <li key={item.id} className={`shrink-0 ${item.full ? "full-only" : ""}`}>
            <a href={`#${item.id}`} className="press flex min-h-9 items-center rounded-full bg-card px-3 text-sm font-semibold text-muted hover:text-text">
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
