import { capacityTone, formatHours } from "@/lib/cycle";
import { cn } from "@/lib/utils";

export function CapacityBar({ committed, capacity }: { committed: number; capacity: number }) {
  const tone = capacityTone(committed, capacity);
  const pct = capacity > 0 ? Math.min(160, (committed / capacity) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">
          {formatHours(committed)} of {formatHours(capacity)} planned
        </span>
        <span
          className={cn(
            "tabular-nums font-semibold",
            tone === "over" && "text-hot",
            tone === "busy" && "text-soon",
            tone === "ok" && "text-muted-foreground",
          )}
        >
          {capacity > 0 ? Math.round((committed / capacity) * 100) : 0}%
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            tone === "over" && "bg-hot",
            tone === "busy" && "bg-soon",
            tone === "ok" && "bg-primary",
          )}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
      {tone === "over" ? (
        <p className="text-xs text-hot">Over capacity — drop something or split the work.</p>
      ) : tone === "busy" ? (
        <p className="text-xs text-soon">Getting full (over 80%).</p>
      ) : null}
    </div>
  );
}
