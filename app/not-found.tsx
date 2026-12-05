import Link from "next/link";
import { Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="max-w-md space-y-4">
        <div aria-hidden className="mx-auto grid size-16 place-items-center rounded-3xl bg-card text-primary shadow-xs ring-1 ring-border">
          <Search className="size-7" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight">We looked everywhere</h1>
        <p className="text-muted-foreground">That page doesn&apos;t exist (yet).</p>
        <Link href="/home" className={buttonVariants()}>
          Back to My Day
        </Link>
      </div>
    </div>
  );
}
