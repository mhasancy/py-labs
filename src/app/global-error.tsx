"use client";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0 }}>
        <main style={{ margin: "10vh auto", maxWidth: 560, padding: 24 }}>
          <title>Page error · PyLabs</title>
          <h1>PyLabs could not load this page.</h1>
          <p>Please retry. If the problem continues, use the reference in the server logs.</p>
          <button type="button" onClick={retry} style={{ padding: "10px 16px" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
