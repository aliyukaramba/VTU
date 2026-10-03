"use client";

import { useEffect } from "react";
import { ErrorLink, ErrorScreen } from "@/components/ui/ErrorScreen";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app] unhandled error", error);
  }, [error]);

  return (
    <ErrorScreen
      title="This page didn't load"
      reference={error.digest}
      actions={
        <>
          <button onClick={reset} className="tap-scale inline-flex items-center justify-center rounded-pill bg-accent px-5 py-3.5 text-[15px] font-semibold text-white">
            Try again
          </button>
          <ErrorLink href="/dashboard">Back to your dashboard</ErrorLink>
          <ErrorLink href="/support">Contact support</ErrorLink>
        </>
      }
    >
      Something on our side got in the way. Your money and account are safe. Try again, and if it still won&apos;t load, let support know with the reference below.
    </ErrorScreen>
  );
}
