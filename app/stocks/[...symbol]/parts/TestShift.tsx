"use client";
// TEST ONLY (do not merge): pushes the page down 80px after 1.5s, to show the Load check fails.
import { useEffect, useState } from "react";
export function TestShift() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setH(80), 1500);
    return () => clearTimeout(t);
  }, []);
  return <div style={{ height: h }} />;
}
