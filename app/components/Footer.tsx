"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { wrap } from "@/app/components/ds/Section";
import { DesktopFooter } from "./footer/DesktopFooter";
import { PhoneFooter } from "./footer/PhoneFooter";
import { DesktopRethink, PhoneRethink, type Variant } from "./footer/Rethink";
import { SignedOut } from "@/app/components/auth/AuthState";

// PREVIEW ONLY: ?footer=a|b|c shows one of the new directions; no parameter shows today's footer.
export default function Footer() {
  const pathname = usePathname();
  const landing = pathname === "/";
  const agents = !(pathname === "/agents" || pathname.startsWith("/agents/") || pathname === "/connect");
  const [variant, setVariant] = useState<Variant | null>(null);
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("footer");
    if (v === "a" || v === "b" || v === "c") setVariant(v);
  }, []);
  return (
    <footer className={cn(wrap, "mt-16 md:mt-24 text-sm")}>
      <div className="hidden md:block">
        {variant ? <DesktopRethink variant={variant} landing={landing} /> : <DesktopFooter landing={landing} agents={agents} />}
      </div>
      <div className="md:hidden">
        {variant ? (
          <SignedOut>
            <PhoneRethink variant={variant} landing={landing} />
          </SignedOut>
        ) : (
          <PhoneFooter landing={landing} />
        )}
      </div>
    </footer>
  );
}
