import { Skeleton } from "@/components/ui/skeleton";

export default function BondsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="h-4 w-[34rem] max-w-full" />
      </div>
      <Skeleton className="h-16 rounded-[var(--radius-card)]" />
      <Skeleton className="h-20 rounded-[var(--radius-card)]" />
      <Skeleton className="h-96 rounded-[var(--radius-card)]" />
    </div>
  );
}
