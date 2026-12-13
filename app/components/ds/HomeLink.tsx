"use client";
import Link from "next/link";
import { AuthSwitch } from "@/app/components/auth/AuthState";
import { LinkButton } from "./Button";

/**
 * "Home" for whoever is looking: the dashboard when signed in, the landing page when not.
 * Don't link signed-in people to "/" and count on the proxy to send them on: a client-side
 * navigation can show the landing page from the router's cache, Sign up and all. Both links
 * are in the server HTML and CSS shows the right one (see AuthState), so nothing swaps.
 */
export function HomeLink(props: Omit<React.ComponentProps<typeof Link>, "href">) {
  return <AuthSwitch signedIn={<Link href="/dashboard" {...props} />} signedOut={<Link href="/" {...props} />} />;
}

/** The same, as a button. */
export function HomeButton(props: Omit<React.ComponentProps<typeof LinkButton>, "href">) {
  return <AuthSwitch signedIn={<LinkButton href="/dashboard" {...props} />} signedOut={<LinkButton href="/" {...props} />} />;
}
