/** A small picture made from a wallet address, so the same wallet always looks the same. */
export function WalletAvatar({ address, size = 36 }: { address: string; size?: number }) {
  let hash = 2166136261;
  for (let i = 0; i < address.length; i++) {
    hash ^= address.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hue = (hash >>> 0) % 360;
  const cells: string[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const code = address.charCodeAt((row * 3 + col + 7) % address.length) + (hash >>> (row + col));
      if (code % 2 === 0) {
        cells.push(`M${col + 1} ${row + 1}h1v1h-1z`);
        if (col < 2) cells.push(`M${5 - col} ${row + 1}h1v1h-1z`);
      }
    }
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 7 7" width={size} height={size} className="shrink-0 rounded-full" style={{ background: `hsl(${hue} 45% 22%)` }}>
      <path d={cells.join("")} fill={`hsl(${hue} 85% 72%)`} />
    </svg>
  );
}
