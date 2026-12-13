"use client";
import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { wrap } from "@/app/components/ds/Section";
import { FooterLedger, FooterWordmark } from "./footer/DesktopFooters";
import { PhoneCompact, PhoneFull } from "./footer/PhoneFooters";

// PREVIEW ONLY (readme-shots/footer): ?footer=a|b picks the desktop footer, ?phone=a|b the phone one.
const noop = () => () => {};
function useParam(name: string, fallback: string) {
  return useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).get(name) ?? fallback,
    () => fallback,
  );
}

export default function Footer() {
  const landing = usePathname() === "/";
  const desk = useParam("footer", "a");
  const phone = useParam("phone", "a");
  return (
    <footer className={cn(wrap, "mt-16 md:mt-24 text-sm")}>
      <div className="hidden md:block">{desk === "b" ? <FooterWordmark landing={landing} /> : <FooterLedger landing={landing} />}</div>
      <div className="md:hidden">{phone === "b" ? <PhoneCompact landing={landing} /> : <PhoneFull landing={landing} />}</div>
    </footer>
  );
}
