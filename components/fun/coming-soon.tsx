import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

type Props = {
  icon: LucideIcon;
  title: string;
  phase: number;
  blurb: string;
};

/** Placeholder for screens that arrive in a later phase. */
export function ComingSoon({ icon: Icon, title, phase, blurb }: Props) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center pt-10 text-center">
      <div aria-hidden className="mb-4 grid size-20 place-items-center rounded-3xl bg-card text-primary shadow-xs ring-1 ring-border">
        <Icon className="size-8" />
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted-foreground">{blurb}</p>
      <Card className="mt-6 w-full">
        <CardContent className="text-sm text-muted-foreground">
          This screen is planned for <span className="font-semibold text-foreground">Phase {phase}</span>. The menu
          is already wired up so you can see where everything will live.
        </CardContent>
      </Card>
    </div>
  );
}
