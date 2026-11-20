"use client";

/**
 * Last-resort boundary for errors thrown by the root layout itself.
 * It replaces <html>, so it can't rely on fonts, providers or Tailwind tokens.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#f3f4f1",
          color: "#111614",
        }}
      >
        <main style={{ maxWidth: 520, padding: 24 }}>
          <p style={{ color: "#d21f2b", fontFamily: "monospace", fontSize: 12 }}>Error</p>
          <h1 style={{ fontSize: 40, lineHeight: 1, letterSpacing: "-0.03em", margin: "8px 0 16px" }}>
            Clinikkit couldn&rsquo;t start
          </h1>
          <p style={{ color: "#59625d", lineHeight: 1.55 }}>
            Something failed while loading the site. Try again, or reload the page.
            {error.digest ? ` Reference ${error.digest}.` : ""}
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 20,
              padding: "12px 18px",
              border: 0,
              borderRadius: 8,
              background: "#111614",
              color: "#f3f4f1",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
