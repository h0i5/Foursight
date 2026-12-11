"use client";
import { useEffect } from "react";
import { deleteCookie } from "cookies-next";
import { useRouter } from "next/navigation";
import Loading from "@/app/components/Loading";

export default function Logout() {
  const router = useRouter();
  useEffect(() => {
    // Every cookie a sign-in sets, including the name and email Google sign-in leaves.
    for (const name of ["token", "clientID", "username", "email"]) deleteCookie(name);
    router.replace("/");
  }, [router]);
  return <Loading />;
}
