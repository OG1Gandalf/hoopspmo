import { differenceInCalendarDays, parseISO } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDuration } from "@/lib/utils/dates";
import { ProgressRing } from "./progress-ring";

type Cycle = {
  id: string;
  name: string;
  goal: string | null;
  endDate: string;
  done: number;
  total: number;
};

export function ThisWeek({ cycle, today, myMinutes }: { cycle: Cycle | null; today: string; myMinutes: number }) {
  const daysLeft = cycle ? Math.max(0, differenceInCalendarDays(parseISO(cycle.endDate), parseISO(today))) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-extrabold">This week</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {cycle ? (
          <div className="flex items-center gap-4">
            <ProgressRing
              value={cycle.total === 0 ? 0 : cycle.done / cycle.total}
              label={`${cycle.done}/${cycle.total}`}
              sublabel="done"
            />
            <div className="min-w-0 leading-snug">
              <p className="text-sm font-bold">{cycle.name}</p>
              {cycle.goal ? <p className="mt-1 text-xs text-muted-foreground">{cycle.goal}</p> : null}
              <p className="mt-1 text-xs font-semibold text-primary">
                {daysLeft === 0 ? "Last day!" : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No active cycle. Plan one to see progress here.</p>
        )}
        <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5">
          <span className="text-sm font-semibold">Hours I&apos;ve logged</span>
          <span className="text-sm font-extrabold tabular-nums">{formatDuration(myMinutes)}</span>
        </div>
      </CardContent>
    </Card>
  );
}
