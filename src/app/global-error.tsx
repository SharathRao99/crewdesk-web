"use client";

// The last safety net: an error in the root layout itself. It replaces the whole page, so it brings its own
// <html> and plain styles (the app's CSS may be the thing that failed).
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100svh", display: "grid", placeItems: "center", padding: 24, fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 380, textAlign: "center" }}>
          <h1 style={{ fontSize: 18 }}>Something went wrong</h1>
          <p style={{ color: "#666", fontSize: 14 }}>Please try again. If it keeps happening, tell your administrator.</p>
          <button onClick={reset} style={{ minHeight: 44, padding: "0 20px", border: 0, borderRadius: 10, background: "#4f46e5", color: "#fff", fontWeight: 600 }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
