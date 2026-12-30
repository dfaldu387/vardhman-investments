import { Skeleton } from "@/components/ui/skeleton";
import { KpiCardSkeleton } from "@/components/data/kpi-card";

export default function AdminLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <KpiCardSkeleton key={i} />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.35fr]">
        <Skeleton className="h-72 rounded-[var(--radius-card)]" />
        <Skeleton className="h-72 rounded-[var(--radius-card)]" />
      </div>

      <Skeleton className="h-96 rounded-[var(--radius-card)]" />
    </div>
  );
}
