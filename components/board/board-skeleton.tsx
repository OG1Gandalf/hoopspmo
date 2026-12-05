import { Skeleton } from "@/components/ui/skeleton";

export function BoardSkeleton() {
  return (
    <div className="flex flex-1 gap-3 overflow-hidden" aria-busy="true" aria-label="Loading board">
      {[3, 2, 4, 2, 1].map((cards, i) => (
        <div key={i} className="w-72 shrink-0 space-y-2 rounded-2xl bg-muted/50 p-2">
          <Skeleton className="h-6 w-32" />
          {Array.from({ length: cards }, (_, j) => (
            <Skeleton key={j} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ))}
    </div>
  );
}
