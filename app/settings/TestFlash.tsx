"use client";
// TEST ONLY (do not merge): a "Sign in" link in a header for the first second, and two
// buttons in the normal flow that overlap, to show the Load check fails on both.
import { useEffect, useState } from "react";
export function TestFlash() {
  const [early, setEarly] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setEarly(false), 1000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div>
      <header style={{ height: 24 }}>
        <a href="/login" style={{ visibility: early ? "visible" : "hidden" }}>Sign in</a>
      </header>
      <div style={{ display: "flex", flexDirection: "column", width: 120 }}>
        <button style={{ height: 40 }}>Save one</button>
        <button style={{ height: 40, marginTop: -10 }}>Save two</button>
      </div>
    </div>
  );
}
