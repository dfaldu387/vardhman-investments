"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const ORDER = ["light", "dark", "system"] as const;
type Mode = (typeof ORDER)[number];

const META: Record<Mode, { icon: typeof Sun; label: string }> = {
  light: { icon: Sun, label: "Light" },
  dark: { icon: Moon, label: "Dark" },
  system: { icon: Monitor, label: "System" },
};

/**
 * Cycles light → dark → system.
 *
 * Renders a neutral placeholder until mounted: the resolved theme is not known
 * on the server, and guessing would flash the wrong icon on first paint.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        className={className}
        aria-hidden
        disabled
      >
        <Sun className="size-4 opacity-0" />
      </Button>
    );
  }

  const current = (ORDER.includes(theme as Mode) ? theme : "system") as Mode;
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const Icon = META[current === "system" ? "system" : current].icon;

  const describe =
    current === "system"
      ? `Following your system (${resolvedTheme === "dark" ? "dark" : "light"})`
      : `${META[current].label} theme`;

  return (
    // Its own provider, so the toggle also works outside the app shell
    // (the sign-in screen). Nested providers are harmless.
    <TooltipProvider>
      <Tooltip delayDuration={200}>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setTheme(next)}
            aria-label={`${describe}. Switch to ${META[next].label.toLowerCase()}.`}
            className={cn("transition-transform active:scale-95", className)}
          >
            <Icon className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {describe} — switch to {META[next].label.toLowerCase()}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Three explicit choices, for the settings page. */
export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const current = (
    mounted && ORDER.includes(theme as Mode) ? theme : "system"
  ) as Mode;

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="inline-flex gap-1 rounded-md border border-border bg-secondary p-1"
    >
      {ORDER.map((mode) => {
        const { icon: Icon, label } = META[mode];
        const active = mounted && current === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(mode)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[0.8125rem] font-medium transition-colors",
              active
                ? "bg-card text-foreground shadow-card"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
