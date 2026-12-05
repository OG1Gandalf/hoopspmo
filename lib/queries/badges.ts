import type { Supabase } from "@/lib/supabase/client";
import { unwrap } from "./errors";

export type Badge = { id: string; code: string; name: string; description: string };
export type EarnedBadge = { userId: string; badgeId: string; earnedAt: string };

export async function fetchBadges(supabase: Supabase): Promise<Badge[]> {
  return unwrap(await supabase.from("badges").select("id, code, name, description").order("name"), "badges");
}

export async function fetchEarnedBadges(supabase: Supabase, userIds: string[]): Promise<EarnedBadge[]> {
  if (userIds.length === 0) return [];
  const rows = unwrap(
    await supabase
      .from("user_badges")
      .select("user_id, badge_id, earned_at")
      .in("user_id", userIds)
      .order("earned_at", { ascending: false }),
    "earned badges",
  );
  return rows.map((r) => ({ userId: r.user_id, badgeId: r.badge_id, earnedAt: r.earned_at }));
}
