"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner } from "sonner";

/** Sonner, kept in step with the active theme. */
export function Toaster() {
  const { resolvedTheme } = useTheme();

  return (
    <Sonner
      position="bottom-right"
      closeButton
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-[var(--radius-card)] !border !border-border !bg-card !text-foreground !shadow-overlay",
          description: "!text-muted-foreground",
          actionButton: "!bg-primary !text-primary-foreground",
        },
      }}
    />
  );
}
