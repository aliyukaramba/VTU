"use client";

import { useEffect } from "react";

/** Last-resort screen when even the root layout fails, so it carries its own <html> and styles. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app] fatal error", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#E1E4E7", color: "#123F78" }}>
        <div style={{ maxWidth: 420, margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Something went wrong</h1>
          <p style={{ color: "#68747E", lineHeight: 1.5 }}>
            That wasn&apos;t supposed to happen, and it isn&apos;t anything you did. Please try again in a moment.
          </p>
          <button
            onClick={reset}
            style={{ marginTop: 12, padding: "14px 20px", borderRadius: 999, border: 0, background: "#16BAC6", color: "#fff", fontSize: 15, fontWeight: 600 }}
          >
            Try again
          </button>
          {error.digest && <p style={{ marginTop: 20, fontSize: 11, color: "#68747E" }}>Reference: {error.digest}</p>}
        </div>
      </body>
    </html>
  );
}
