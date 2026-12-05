import { cn } from "@/lib/utils";
import { PLATFORMS, PRIORITIES, TASK_TYPES } from "@/lib/domain";
import type { Platform, TaskPriority, TaskType } from "@/lib/types";

export function TypeIcon({ type, className }: { type: TaskType; className?: string }) {
  const Icon = TASK_TYPES[type].icon;
  return <Icon className={className} aria-hidden />;
}

export function PlatformIcon({ platform, className }: { platform: Platform; className?: string }) {
  const Icon = PLATFORMS[platform].icon;
  return <Icon className={className} aria-hidden />;
}

export function PriorityDot({ priority, className }: { priority: TaskPriority; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2.5 shrink-0 rounded-full", PRIORITIES[priority].dot, className)}
    />
  );
}
