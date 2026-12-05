"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, SmilePlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { MOODS } from "@/lib/domain";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useToday } from "@/lib/hooks/use-today";
import { fetchStandupHistory, fetchStandupsForDate, nudgeStandup, setStandupReaction, type Standup } from "@/lib/queries/standups";
import { REACTIONS } from "@/lib/reactions";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

export function StandupsPage() {
  const { workspace, team, me } = useIdentity();
  const today = useToday();
  const [date, setDate] = useState<string | null>(null);
  const viewDate = date ?? today;

  const queryClient = useQueryClient();
  const [historyUserId, setHistoryUserId] = useState<string | null>(null);
  const historyId = historyUserId ?? me?.id ?? team[0]?.id ?? "";

  const feedQuery = useQuery({
    queryKey: queryKeys.standups(workspace.id, viewDate),
    queryFn: () => fetchStandupsForDate(getBrowserSupabase(), workspace.id, viewDate),
    refetchInterval: 15_000,
  });
  const historyQuery = useQuery({
    queryKey: queryKeys.standupHistory(workspace.id, historyId),
    queryFn: () => fetchStandupHistory(getBrowserSupabase(), workspace.id, historyId),
    enabled: Boolean(historyId),
  });

  const posted = feedQuery.data ?? [];
  const postedIds = new Set(posted.map((s) => s.userId));
  const waiting = team.filter((m) => !postedIds.has(m.id));
  const isToday = viewDate === today;

  const shift = (days: number) => {
    setDate(format(addDays(parseISO(viewDate), days), "yyyy-MM-dd"));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Standups</h1>
          <p className="mt-1 text-sm text-muted-foreground">Yesterday, today, blockers — one post per person per day.</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button size="icon-sm" variant="outline" aria-label="Previous day" onClick={() => shift(-1)}>
            <ChevronLeft />
          </Button>
          <Input
            type="date"
            value={viewDate}
            onChange={(e) => {
              if (!e.target.value) return;
              setDate(e.target.value);
            }}
            aria-label="Standup date"
            className="w-40"
          />
          <Button size="icon-sm" variant="outline" aria-label="Next day" onClick={() => shift(1)}>
            <ChevronRight />
          </Button>
          {!isToday ? (
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => setDate(null)}
            >
              Today
            </Button>
          ) : null}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {feedQuery.isPending ? (
            <Skeleton className="h-40 rounded-2xl" />
          ) : posted.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
              Nobody has posted for {format(parseISO(viewDate), "EEEE d MMMM")} yet.
            </p>
          ) : (
            posted.map((standup) => (
              <StandupFeedCard
                key={standup.id}
                standup={standup}
                meId={me?.id ?? null}
                onReact={async (emoji, on) => {
                  if (!me) {
                    toast("Pick who you are first");
                    return;
                  }
                  try {
                    await setStandupReaction(getBrowserSupabase(), standup.id, me.id, emoji, on);
                    await queryClient.invalidateQueries({ queryKey: queryKeys.standups(workspace.id, viewDate) });
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Couldn't react");
                  }
                }}
              />
            ))
          )}
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl bg-card p-4 shadow-xs">
            <h2 className="font-extrabold">Hasn&apos;t posted</h2>
            {waiting.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Everyone is in. Nice.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {waiting.map((member) => (
                  <li key={member.id} className="flex items-center gap-2">
                    <PersonAvatar person={member} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{member.full_name}</span>
                    {isToday && me && member.id !== me.id ? (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await nudgeStandup(getBrowserSupabase(), {
                              workspaceId: workspace.id,
                              targetUserId: member.id,
                              actorName: me.full_name,
                            });
                            toast.success(`Nudged ${member.full_name.split(" ")[0]}`);
                          } catch (error) {
                            toast.error(error instanceof Error ? error.message : "Couldn't send the nudge");
                          }
                        }}
                      >
                        Nudge
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl bg-card p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-extrabold">Last 14</h2>
              <OptionSelect
                aria-label="History person"
                value={historyId || null}
                onValueChange={(id) => setHistoryUserId(id)}
                options={team.map((m) => ({ value: m.id, label: m.full_name }))}
                className="w-40"
                size="sm"
              />
            </div>
            {historyQuery.isPending ? (
              <Skeleton className="h-32" />
            ) : (historyQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No standups yet.</p>
            ) : (
              <ol className="space-y-3">
                {(historyQuery.data ?? []).map((row) => (
                  <li key={row.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                    <p className="text-xs font-bold text-muted-foreground">{format(parseISO(row.date), "EEE d MMM")}</p>
                    {row.today ? <p className="mt-0.5 text-sm">{row.today}</p> : null}
                    {row.blockers ? <p className="mt-0.5 text-xs text-hot">Blocked: {row.blockers}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function StandupFeedCard({
  standup,
  meId,
  onReact,
}: {
  standup: Standup;
  meId: string | null;
  onReact: (emoji: string, on: boolean) => Promise<void>;
}) {
  const { team } = useIdentity();
  const person = team.find((m) => m.id === standup.userId);
  const MoodIcon = standup.mood ? MOODS[standup.mood].icon : null;
  const grouped = REACTIONS.map((reaction) => {
    const users = standup.reactions.filter((r) => r.emoji === reaction.id).map((r) => r.userId);
    return {
      ...reaction,
      count: users.length,
      mine: meId !== null && users.includes(meId),
      names: users.map((id) => team.find((m) => m.id === id)?.full_name ?? "someone"),
    };
  });

  return (
    <article className="rounded-2xl bg-card p-4 shadow-xs">
      <header className="flex items-center gap-3">
        {person ? <PersonAvatar person={person} /> : <span aria-hidden className="size-8 rounded-full bg-muted" />}
        <div className="min-w-0 flex-1">
          <p className="font-extrabold">{person?.full_name ?? "Someone"}</p>
          <p className="text-xs text-muted-foreground">{format(parseISO(standup.createdAt), "h:mm a")}</p>
        </div>
        {standup.mood && MoodIcon ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs font-semibold">
            <MoodIcon className="size-3.5" aria-hidden />
            {MOODS[standup.mood].label}
          </span>
        ) : null}
      </header>
      <dl className="mt-3 grid gap-2 sm:grid-cols-3">
        <Block label="Yesterday" text={standup.yesterday} />
        <Block label="Today" text={standup.today} />
        <Block label="Blockers" text={standup.blockers} hot />
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-1">
        {grouped
          .filter((g) => g.count > 0)
          .map((g) => (
            <button
              key={g.id}
              type="button"
              title={g.names.join(", ")}
              aria-pressed={g.mine}
              aria-label={`${g.label} ${g.count}${g.mine ? ", you reacted" : ""}`}
              onClick={() => void onReact(g.id, !g.mine)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-xs font-bold outline-none aria-pressed:border-primary aria-pressed:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <g.icon className="size-3.5" aria-hidden /> {g.count}
            </button>
          ))}
        {meId ? (
          <Popover>
            <PopoverTrigger render={<Button variant="ghost" size="icon-xs" aria-label="Add reaction" />}>
              <SmilePlus aria-hidden />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto flex-row gap-1 p-1.5">
              {grouped.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-label={g.label}
                  onClick={() => void onReact(g.id, !g.mine)}
                  className="grid size-8 place-items-center rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <g.icon className="size-4" aria-hidden />
                </button>
              ))}
            </PopoverContent>
          </Popover>
        ) : null}
      </div>
    </article>
  );
}

function Block({ label, text, hot }: { label: string; text: string | null; hot?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 whitespace-pre-wrap text-sm", !text && "text-muted-foreground", hot && text && "text-hot")}>
        {text || "—"}
      </dd>
    </div>
  );
}
