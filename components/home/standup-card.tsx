"use client";

import { Check, PenLine } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MOODS } from "@/lib/domain";
import { showXp } from "@/lib/fun";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useToday } from "@/lib/hooks/use-today";
import { upsertStandup, type Standup } from "@/lib/queries/standups";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { MOOD_KEYS, type Mood, type TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO, subDays } from "date-fns";
import { useRouter } from "next/navigation";
import type { PlanItem } from "@/lib/queries/plans";

type Props = {
  posted: Standup | null;
  tasks: TaskCard[];
  planItems: PlanItem[];
};

export function StandupCard({ posted, tasks, planItems }: Props) {
  const { me, workspace } = useIdentity();
  const today = useToday();
  const queryClient = useQueryClient();
  const router = useRouter();
  const yesterday = format(subDays(parseISO(today), 1), "yyyy-MM-dd");

  const suggestions = useMemo(() => {
    const doneYesterday = tasks
      .filter((t) => t.assigneeId === me?.id && t.completedAt && t.completedAt.slice(0, 10) === yesterday)
      .map((t) => t.title);
    const planToday = planItems.map((item) => {
      if (item.customTitle) return item.customTitle;
      const task = tasks.find((t) => t.id === item.taskId);
      return task?.title ?? "";
    }).filter(Boolean);
    return {
      yesterday: doneYesterday.join("\n"),
      today: planToday.join("\n"),
    };
  }, [me?.id, planItems, tasks, yesterday]);

  const [editing, setEditing] = useState(!posted);
  const [yesterdayText, setYesterdayText] = useState(posted?.yesterday ?? suggestions.yesterday);
  const [todayText, setTodayText] = useState(posted?.today ?? suggestions.today);
  const [blockers, setBlockers] = useState(posted?.blockers ?? "");
  const [mood, setMood] = useState<Mood | null>(posted?.mood ?? null);
  const [saving, setSaving] = useState(false);

  const seenId = posted?.id ?? "new";
  const [seen, setSeen] = useState(seenId);
  if (seen !== seenId) {
    setSeen(seenId);
    setYesterdayText(posted?.yesterday ?? suggestions.yesterday);
    setTodayText(posted?.today ?? suggestions.today);
    setBlockers(posted?.blockers ?? "");
    setMood(posted?.mood ?? null);
    setEditing(!posted);
  }

  const save = async () => {
    if (!me) {
      toast("Pick who you are first");
      return;
    }
    setSaving(true);
    try {
      const result = await upsertStandup(getBrowserSupabase(), {
        workspaceId: workspace.id,
        userId: me.id,
        date: today,
        yesterday: yesterdayText.trim() || null,
        today: todayText.trim() || null,
        blockers: blockers.trim() || null,
        mood,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.standups(workspace.id, today) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.standupHistory(workspace.id, me.id) });
      setEditing(false);
      if (result.streak !== null) {
        toast.success(`${result.streak}-day streak`);
        showXp(5);
        router.refresh();
      } else toast.success("Standup saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the standup");
    } finally {
      setSaving(false);
    }
  };

  if (posted && !editing) {
    return (
      <section className="rounded-2xl bg-card p-4 shadow-xs ring-1 ring-done/30">
        <div className="flex items-start gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-done/15 text-foreground">
            <Check className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold">Today&apos;s standup is posted</p>
            {posted.mood ? <p className="text-sm text-muted-foreground">Feeling {MOODS[posted.mood].label.toLowerCase()}</p> : null}
            {posted.blockers ? <p className="mt-1 text-sm text-hot">Blocked: {posted.blockers}</p> : null}
          </div>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setEditing(true)}>
            Edit
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-card p-4 shadow-xs">
      <div className="mb-3 flex items-center gap-2">
        <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
          <PenLine className="size-5" />
        </div>
        <div>
          <h2 className="font-extrabold">Daily standup</h2>
          <p className="text-xs text-muted-foreground">Yesterday, today, blockers. Pre-filled from your work.</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Yesterday" value={yesterdayText} onChange={setYesterdayText} />
        <Field label="Today" value={todayText} onChange={setTodayText} />
        <Field label="Blockers" value={blockers} onChange={setBlockers} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {MOOD_KEYS.map((key) => {
          const Item = MOODS[key];
          const active = mood === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setMood(active ? null : key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1",
                active ? "bg-primary text-primary-foreground ring-primary" : "bg-muted text-muted-foreground ring-transparent hover:text-foreground",
              )}
            >
              <Item.icon className="size-3.5" />
              {Item.label}
            </button>
          );
        })}
        <Button className="ml-auto rounded-xl" onClick={() => void save()} disabled={saving}>
          {posted ? "Save" : "Post standup"}
        </Button>
      </div>
    </section>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-1">
      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
      <Textarea value={value} onChange={(e) => onChange(e.target.value)} className="min-h-20" />
    </label>
  );
}
