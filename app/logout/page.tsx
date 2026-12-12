"use client";
import { useEffect } from "react";
import { deleteCookie } from "cookies-next";
import { StatusScreen } from "@/app/components/ds/StatusScreen";
import { forgetProfile } from "@/app/lib/profile";

export default function Logout() {
  useEffect(() => {
    // Every cookie a sign-in sets, including the name and email Google sign-in leaves.
    for (const name of ["token", "clientID", "username", "email"]) deleteCookie(name);
    forgetProfile();
    // A full page load, not router.replace: the router remembers that "/" sent a
    // signed-in visitor to /dashboard and would land there, signed out.
    window.location.replace("/");
  }, []);
  return <StatusScreen busy title="Signing you out" />;
}
