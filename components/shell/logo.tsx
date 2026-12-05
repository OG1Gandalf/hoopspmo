import { Clapperboard } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ showName = true, className }: { showName?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
      >
        <Clapperboard className="size-[1.1rem]" />
      </span>
      {showName ? <span className="text-lg font-extrabold tracking-tight">hoops</span> : null}
    </span>
  );
}
