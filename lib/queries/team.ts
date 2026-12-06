import { cache } from "react";
import type { MemberRole, TeamMember, Workspace } from "@/lib/types";
import { SetupError } from "./errors";
import { unwrap } from "./errors";
import { requireSupabase } from "./server";

export type { TeamMember, Workspace };

export type WorkspaceAndTeam = {
  workspace: Workspace;
  team: TeamMember[];
  myRole: MemberRole | null;
};

function asSetupOrThrow(error: { code?: string; message: string } | null, what: string) {
  if (!error) return;
  if (error.code === "PGRST205" || error.code === "42P01" || error.message.includes("role")) {
    throw new SetupError(`Could not find ${what}. Have the database migrations been applied?`, "database");
  }
  throw new Error(`Failed to load ${what}: ${error.message}`);
}

/** Active membership workspace (most recently joined) plus its active members. */
export const getWorkspaceAndTeam = cache(async (): Promise<WorkspaceAndTeam> => {
  const supabase = await requireSupabase();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("Not signed in.");
  }

  const profileRes = await supabase
    .from("profiles")
    .select("id")
    .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
    .is("deleted_at", null)
    .maybeSingle();
  asSetupOrThrow(profileRes.error, "your profile");
  if (!profileRes.data) {
    throw new Error("No profile found for the signed-in user.");
  }

  const membershipRes = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", profileRes.data.id)
    .eq("is_active", true)
    .order("joined_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  asSetupOrThrow(membershipRes.error, "your workspace membership");
  if (!membershipRes.data) {
    throw new Error("You are not a member of any workspace. Ask for an invite or create a team.");
  }

  const workspaceRes = await supabase
    .from("workspaces")
    .select("id, name, timezone, week_starts_on, settings")
    .eq("id", membershipRes.data.workspace_id)
    .maybeSingle();
  asSetupOrThrow(workspaceRes.error, "the workspace");
  if (!workspaceRes.data) {
    throw new Error("Workspace missing. Did you run supabase/seed.sql?");
  }

  const row = workspaceRes.data;
  const workspace: Workspace = {
    ...row,
    settings:
      row.settings && typeof row.settings === "object" && !Array.isArray(row.settings)
        ? (row.settings as Record<string, unknown>)
        : {},
  };

  const myRole = (membershipRes.data.role as MemberRole | null) ?? "member";

  const members = unwrap(
    await supabase
      .from("workspace_members")
      .select("user_id, role")
      .eq("workspace_id", workspace.id)
      .eq("is_active", true),
    "workspace members",
  );

  const profiles = unwrap(
    await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, role_title, emoji_status, current_streak, xp")
      .in(
        "id",
        members.map((m) => m.user_id),
      )
      .order("full_name"),
    "team profiles",
  );

  const roleByUser = new Map(members.map((m) => [m.user_id, m.role as MemberRole]));
  const team: TeamMember[] = profiles.map((p) => ({
    id: p.id,
    full_name: p.full_name,
    avatar_url: p.avatar_url,
    role_title: p.role_title,
    emoji_status: p.emoji_status,
    current_streak: p.current_streak,
    xp: p.xp,
    member_role: roleByUser.get(p.id) ?? "member",
  }));

  return { workspace, team, myRole };
});
