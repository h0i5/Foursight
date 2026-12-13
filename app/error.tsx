"use client";
import { useEffect } from "react";
import { Button } from "@/app/components/ds/Button";
import { HomeButton } from "@/app/components/ds/HomeLink";
import { StatusScreen } from "@/app/components/ds/StatusScreen";

/** A page that crashed, in the site's own look instead of Next.js's plain error page. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatusScreen
      title="Something went wrong"
      body="This page hit an error. Your account and orders are fine."
      actions={
        <>
          <Button onClick={reset}>Try again</Button>
          <HomeButton variant="secondary">Go home</HomeButton>
        </>
      }
    />
  );
}
