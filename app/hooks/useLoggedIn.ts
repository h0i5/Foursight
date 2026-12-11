"use client";
import { getCookie } from "cookies-next";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** True when a session cookie is present. Re-checks on every route change. */
export function useLoggedIn() {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    setLoggedIn(!!getCookie("token"));
  }, [pathname]);
  return loggedIn;
}
