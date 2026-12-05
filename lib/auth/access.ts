import type { AuthMode } from "@/lib/env";

export type AccessInput = {
  email: string | null | undefined;
  emailVerified: boolean;
  mode: AuthMode;
  adminEmails: string[];
  /** Already an active workspace_members row for this profile. */
  isActiveMember: boolean;
  /** Pending invite for this email (accepted_at is null). */
  hasPendingInvite: boolean;
  /** True when no workspace exists yet (first bootstrap). */
  workspaceExists: boolean;
};

export type AccessResult =
  | { ok: true; reason: "member" | "invite" | "admin_bootstrap" | "open" }
  | { ok: false; reason: "no_email" | "unverified" | "not_invited" };

/** Pure access rules used by the callback and covered by unit tests. */
export function checkAccess(input: AccessInput): AccessResult {
  const email = input.email?.trim().toLowerCase() ?? "";
  if (!email) return { ok: false, reason: "no_email" };
  if (!input.emailVerified) return { ok: false, reason: "unverified" };

  if (input.isActiveMember) return { ok: true, reason: "member" };

  if (input.mode === "open") return { ok: true, reason: "open" };

  if (input.hasPendingInvite) return { ok: true, reason: "invite" };

  if (!input.workspaceExists && input.adminEmails.includes(email)) {
    return { ok: true, reason: "admin_bootstrap" };
  }

  return { ok: false, reason: "not_invited" };
}
