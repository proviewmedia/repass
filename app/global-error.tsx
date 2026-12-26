"use client";

import { useEffect } from "react";

// Last resort when the root layout itself fails. It replaces the whole page,
// so it brings its own <html> and plain inline styles.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[global error]", error.digest ?? "", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, -apple-system, sans-serif",
          color: "#0b1a33",
          background: "#fff",
        }}
      >
        <main role="alert" style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Something went wrong</h1>
          <p style={{ color: "#51607a", lineHeight: 1.5, margin: "0 0 24px" }}>
            Repass Connect didn&apos;t load. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              background: "#5b5bd6",
              color: "#fff",
              border: 0,
              borderRadius: 10,
              padding: "12px 20px",
              fontSize: 16,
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
