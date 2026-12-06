"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { fetchBadges, fetchEarnedBadges, type Badge, type EarnedBadge } from "@/lib/queries/badges";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { queryKeys } from "./query-keys";

/** Badge catalog plus who has earned what (polled, since badges are awarded by database triggers). */
export function useBadges() {
  const { workspace, team } = useIdentity();
  const catalog = useQuery({
    queryKey: queryKeys.badges(),
    queryFn: () => fetchBadges(getBrowserSupabase()),
    staleTime: Infinity,
  });
  const earned = useQuery({
    queryKey: queryKeys.earnedBadges(workspace.id),
    queryFn: () => fetchEarnedBadges(getBrowserSupabase(), team.map((m) => m.id)),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  return useMemo(() => {
    const badges: Badge[] = catalog.data ?? [];
    const badgeById = new Map(badges.map((b) => [b.id, b]));
    const byUser = new Map<string, EarnedBadge[]>();
    for (const e of earned.data ?? []) {
      const list = byUser.get(e.userId) ?? [];
      list.push(e);
      byUser.set(e.userId, list);
    }
    return { badges, badgeById, byUser, ready: catalog.isSuccess && earned.isSuccess };
  }, [catalog.data, catalog.isSuccess, earned.data, earned.isSuccess]);
}
