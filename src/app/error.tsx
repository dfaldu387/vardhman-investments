"use client";

import * as React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[vardhman] unhandled route error", error);
  }, [error]);

  return (
    <div className="flex min-h-svh items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-[var(--radius-card)] border border-border bg-card p-6 text-center shadow-card">
        <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-warning-subtle text-warning">
          <AlertTriangle className="size-5" aria-hidden />
        </span>
        <h1 className="text-base font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          We could not load this page. Your data has not been changed.
        </p>
        {error.digest ? (
          <p className="num mt-3 text-[0.6875rem] text-muted-foreground">
            Reference: {error.digest}
          </p>
        ) : null}
        <Button onClick={reset} className="mt-5 w-full">
          <RotateCcw className="size-4" aria-hidden />
          Try again
        </Button>
      </div>
    </div>
  );
}
