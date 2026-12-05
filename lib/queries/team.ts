import { cache } from "react";
import type { TeamMember, Workspace } from "@/lib/types";
import { unwrap } from "./errors";
import { requireSupabase } from "./server";

export type { TeamMember, Workspace };

/** The (single) workspace plus its active members. Cached per request. */
export const getWorkspaceAndTeam = cache(async (): Promise<{ workspace: Workspace; team: TeamMember[] }> => {
  const supabase = await requireSupabase();

  const workspaces = unwrap(
    await supabase.from("workspaces").select("id, name, timezone, week_starts_on, settings").order("created_at").limit(1),
    "the workspace",
  );
  const row = workspaces[0];
  if (!row) {
    throw new Error("No workspace found. Did you run supabase/seed.sql?");
  }

  const workspace: Workspace = {
    ...row,
    settings: row.settings && typeof row.settings === "object" && !Array.isArray(row.settings) ? (row.settings as Record<string, unknown>) : {},
  };

  const members = unwrap(
    await supabase
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", workspace.id)
      .eq("is_active", true),
    "workspace members",
  );

  const team = unwrap(
    await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, role_title, emoji_status, current_streak, xp")
      .in("id", members.map((m) => m.user_id))
      .order("full_name"),
    "team profiles",
  );

  return { workspace, team };
});
