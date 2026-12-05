import "server-only";

import { checkAccess } from "@/lib/auth/access";
import { getAdminEmails, getAuthMode } from "@/lib/env";
import { createServiceSupabase } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

function emailVerified(user: User): boolean {
  if (user.email_confirmed_at) return true;
  const identities = user.identities ?? [];
  for (const identity of identities) {
    const data = identity.identity_data as Record<string, unknown> | undefined;
    if (data?.email_verified === true || data?.email_verified === "true") return true;
  }
  // Confirmed email/password or Google OAuth users are treated as verified.
  const provider = user.app_metadata?.provider;
  return Boolean(user.email && (provider === "email" || provider === "google"));
}

export type AdmitOutcome =
  | { ok: true; profileId: string; reason: string; needsOnboarding: boolean }
  | { ok: false; reason: "unverified" | "not_invited" | "no_email" | "no_profile"; email: string | null };

/** Run after a successful code exchange. Uses service role for admit RPC. */
export async function admitSignedInUser(user: User): Promise<AdmitOutcome> {
  const email = user.email?.trim().toLowerCase() ?? null;
  const verified = emailVerified(user);
  const mode = getAuthMode();
  const adminEmails = getAdminEmails();
  const service = createServiceSupabase();

  const profileRes = await service
    .from("profiles")
    .select("id, onboarding_completed_at")
    .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
    .is("deleted_at", null)
    .maybeSingle();

  // Trigger may lag by a moment on first insert.
  let profile = profileRes.data;
  if (!profile) {
    await new Promise((r) => setTimeout(r, 400));
    const again = await service
      .from("profiles")
      .select("id, onboarding_completed_at")
      .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
      .is("deleted_at", null)
      .maybeSingle();
    profile = again.data;
  }

  if (!profile) {
    return { ok: false, reason: "no_profile", email };
  }

  const memberRes = await service
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", profile.id)
    .eq("is_active", true)
    .limit(1);
  const isActiveMember = (memberRes.data?.length ?? 0) > 0;

  const wsRes = await service.from("workspaces").select("id").limit(1);
  const workspaceExists = (wsRes.data?.length ?? 0) > 0;

  let hasPendingInvite = false;
  if (email && workspaceExists) {
    const invite = await service
      .from("workspace_invites")
      .select("id")
      .eq("workspace_id", wsRes.data![0].id)
      .ilike("email", email)
      .is("accepted_at", null)
      .maybeSingle();
    hasPendingInvite = Boolean(invite.data);
  }

  const access = checkAccess({
    email,
    emailVerified: verified,
    mode,
    adminEmails,
    isActiveMember,
    hasPendingInvite,
    workspaceExists,
  });

  if (!access.ok) {
    return {
      ok: false,
      reason: access.reason === "unverified" ? "unverified" : access.reason === "no_email" ? "no_email" : "not_invited",
      email,
    };
  }

  if (!isActiveMember) {
    const { data, error } = await service.rpc("admit_user_to_workspace", {
      p_auth_user: user.id,
      p_mode: mode,
      p_is_admin: Boolean(email && adminEmails.includes(email)),
    });
    if (error) {
      console.error("admit_user_to_workspace", error.message);
      return { ok: false, reason: "not_invited", email };
    }
    const payload = data as { ok?: boolean; reason?: string; profile_id?: string } | null;
    if (!payload?.ok) {
      return { ok: false, reason: "not_invited", email };
    }
  }

  return {
    ok: true,
    profileId: profile.id,
    reason: access.reason,
    needsOnboarding: !profile.onboarding_completed_at,
  };
}
