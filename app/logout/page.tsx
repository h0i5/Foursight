"use client";
import { useEffect } from "react";
import { deleteCookie } from "cookies-next";
import { useRouter } from "next/navigation";
import Loading from "@/app/components/Loading";

export default function Logout() {
  const router = useRouter();
  useEffect(() => {
    deleteCookie("token");
    deleteCookie("clientID");
    router.replace("/");
  }, [router]);
  return <Loading />;
}
