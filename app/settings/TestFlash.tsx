"use client";
// TEST ONLY (do not merge): a "Sign in" link for the first second, and two buttons that
// overlap, to show the Load check fails on both.
import { useEffect, useState } from "react";
export function TestFlash() {
  const [early, setEarly] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setEarly(false), 1000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div style={{ position: "relative", height: 48 }}>
      <a href="/login" style={{ visibility: early ? "visible" : "hidden" }}>Sign in</a>
      <button style={{ position: "absolute", left: 120, top: 0, width: 120, height: 40 }}>Save one</button>
      <button style={{ position: "absolute", left: 180, top: 10, width: 120, height: 40 }}>Save two</button>
    </div>
  );
}
