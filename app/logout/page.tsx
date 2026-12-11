"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { logout } from "@/app/lib/api";

export default function Logout() {
  const router = useRouter();

  useEffect(() => {
    // Clears every session cookie, not only the token.
    logout();
    router.replace("/");
  }, [router]);

  return (
    <div>
      <p>Logging out...</p>
    </div>
  );
}
