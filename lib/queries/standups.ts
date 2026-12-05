import { format, isWeekend, parseISO, subDays } from "date-fns";
import type { Supabase } from "@/lib/supabase/client";
import type { Mood } from "@/lib/types";
import { unwrap } from "./errors";

const WS = "00000000-0000-0000-0000-000000000000";

export type StandupReaction = { userId: string; emoji: string };

export type Standup = {
  id: string;
  userId: string;
  date: string;
  yesterday: string | null;
  today: string | null;
  blockers: string | null;
  mood: Mood | null;
  createdAt: string;
  reactions: StandupReaction[];
};

type StandupRow = {
  id: string;
  user_id: string;
  date: string;
  yesterday: string | null;
  today: string | null;
  blockers: string | null;
  mood: string | null;
  created_at: string;
  standup_reactions: { user_id: string; emoji: string }[] | null;
};

function toStandup(row: StandupRow): Standup {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    yesterday: row.yesterday,
    today: row.today,
    blockers: row.blockers,
    mood: (row.mood as Mood | null) ?? null,
    createdAt: row.created_at,
    reactions: (row.standup_reactions ?? []).map((r) => ({ userId: r.user_id, emoji: r.emoji })),
  };
}

const SELECT = "id, user_id, date, yesterday, today, blockers, mood, created_at, standup_reactions(user_id, emoji)";

export async function fetchStandupsForDate(supabase: Supabase, workspaceId: string, date: string): Promise<Standup[]> {
  const res = await supabase
    .from("standups")
    .select(SELECT)
    .eq("workspace_id", workspaceId)
    .eq("date", date)
    .order("created_at");
  return unwrap(res, "standups").map(toStandup);
}

export async function fetchStandupHistory(supabase: Supabase, workspaceId: string, userId: string): Promise<Standup[]> {
  const res = await supabase
    .from("standups")
    .select(SELECT)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .limit(14);
  return unwrap(res, "standup history").map(toStandup);
}

export async function upsertStandup(
  supabase: Supabase,
  input: {
    workspaceId: string;
    userId: string;
    date: string;
    yesterday: string | null;
    today: string | null;
    blockers: string | null;
    mood: Mood | null;
  },
): Promise<{ standupId: string; streak: number | null }> {
  const existing = await supabase
    .from("standups")
    .select("id")
    .eq("user_id", input.userId)
    .eq("date", input.date)
    .maybeSingle();
  if (existing.error) throw new Error(existing.error.message);

  const res = await supabase
    .from("standups")
    .upsert(
      {
        workspace_id: input.workspaceId,
        user_id: input.userId,
        date: input.date,
        yesterday: input.yesterday,
        today: input.today,
        blockers: input.blockers,
        mood: input.mood,
      },
      { onConflict: "user_id,date" },
    )
    .select("id")
    .single();
  if (res.error) throw new Error(res.error.message);

  let streak: number | null = null;
  if (!existing.data) streak = await bumpStreak(supabase, input.userId, input.date);
  return { standupId: res.data.id, streak };
}

async function bumpStreak(supabase: Supabase, userId: string, today: string): Promise<number> {
  const prev = await supabase
    .from("standups")
    .select("date")
    .eq("user_id", userId)
    .lt("date", today)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (prev.error) throw new Error(prev.error.message);

  const profile = await supabase.from("profiles").select("current_streak, longest_streak").eq("id", userId).single();
  if (profile.error) throw new Error(profile.error.message);

  // Weekends don't break a streak: the last standup only has to be on or after the previous workday.
  let previousWorkday = subDays(parseISO(today), 1);
  while (isWeekend(previousWorkday)) previousWorkday = subDays(previousWorkday, 1);
  const kept = prev.data !== null && prev.data.date >= format(previousWorkday, "yyyy-MM-dd");
  const next = kept ? profile.data.current_streak + 1 : 1;
  const longest = Math.max(profile.data.longest_streak, next);
  const update = await supabase.from("profiles").update({ current_streak: next, longest_streak: longest }).eq("id", userId);
  if (update.error) throw new Error(update.error.message);
  return next;
}

export async function setStandupReaction(
  supabase: Supabase,
  standupId: string,
  userId: string,
  emoji: string,
  on: boolean,
): Promise<void> {
  if (on) {
    const { error } = await supabase
      .from("standup_reactions")
      .upsert({ standup_id: standupId, user_id: userId, emoji, workspace_id: WS });
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase
    .from("standup_reactions")
    .delete()
    .eq("standup_id", standupId)
    .eq("user_id", userId)
    .eq("emoji", emoji);
  if (error) throw new Error(error.message);
}

export async function nudgeStandup(
  supabase: Supabase,
  input: { workspaceId: string; targetUserId: string; actorName: string },
): Promise<void> {
  const { error } = await supabase.from("notifications").insert({
    workspace_id: input.workspaceId,
    user_id: input.targetUserId,
    type: "nudge",
    title: `${input.actorName} nudged you to post today's standup`,
    body: "Yesterday / Today / Blockers — takes a minute.",
    link: "/standups",
  });
  if (error) throw new Error(error.message);
}
