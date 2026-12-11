"use client";

/**
 * The last fallback, for a failure in the frame around every page. It draws its own document,
 * so it carries its own few styles instead of the app's stylesheet.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0f1020", color: "#f1f2fa", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 440, padding: 24 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Zolvy did not load</h1>
          <p style={{ color: "#9ea3bf", lineHeight: 1.5 }}>Something failed before the page could be shown. Your wallets and lists are untouched: they live in this browser.</p>
          <button type="button" onClick={() => retry()} style={{ minHeight: 48, padding: "0 24px", border: 0, borderRadius: 999, background: "#4f62ff", color: "#fff", fontSize: 16, fontWeight: 600, cursor: "pointer" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
