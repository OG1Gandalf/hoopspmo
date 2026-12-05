import { Skeleton } from "@/components/ui/skeleton";
import { LoadingMessage } from "@/components/fun/loading-message";

export function ShellSkeleton() {
  return (
    <div className="min-h-dvh">
      <div className="mx-auto flex h-[4.5rem] max-w-[1800px] items-center gap-3 px-4 md:px-8">
        <Skeleton className="h-9 w-32 rounded-full" />
        <div className="ml-auto flex gap-2">
          <Skeleton className="size-10 rounded-full" />
          <Skeleton className="size-10 rounded-full" />
          <Skeleton className="size-10 rounded-full" />
        </div>
      </div>
      <div className="grid min-h-[60dvh] place-items-center">
        <LoadingMessage />
      </div>
    </div>
  );
}
