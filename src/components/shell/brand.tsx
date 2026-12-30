import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-[0.8125rem] font-semibold leading-none tracking-tight text-primary-foreground",
        className,
      )}
    >
      VI
    </span>
  );
}

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark />
      {compact ? null : (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[0.9375rem] font-semibold leading-tight tracking-tight text-foreground">
            Vardhman Investment
          </span>
          <span className="truncate text-[0.6875rem] leading-tight text-muted-foreground">
            Wealth &amp; mutual funds
          </span>
        </span>
      )}
    </span>
  );
}
