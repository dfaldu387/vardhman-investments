"use client";

import * as React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[vardhman] admin route error", error);
  }, [error]);

  return (
    <Card className="mx-auto max-w-lg">
      <CardContent className="pt-5 text-center">
        <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-warning-subtle text-warning">
          <AlertTriangle className="size-5" aria-hidden />
        </span>
        <h2 className="text-base font-semibold tracking-tight">
          The admin data could not be loaded
        </h2>
        <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          This usually means the database migrations have not been applied yet, or
          the signed-in account is not an owner. Nothing has been changed.
        </p>
        {error.digest ? (
          <p className="num mt-3 text-[0.6875rem] text-muted-foreground">
            Reference: {error.digest}
          </p>
        ) : null}
        <Button onClick={reset} className="mt-5">
          <RotateCcw className="size-4" aria-hidden />
          Retry
        </Button>
      </CardContent>
    </Card>
  );
}
