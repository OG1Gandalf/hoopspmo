"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { MemberRole, TeamMember, Workspace } from "@/lib/types";

type Identity = {
  workspace: Workspace;
  team: TeamMember[];
  /** Signed-in profile (from Supabase Auth). */
  me: TeamMember | null;
  myRole: MemberRole | null;
  isAdmin: boolean;
  ready: boolean;
};

const IdentityContext = createContext<Identity | null>(null);

export function IdentityProvider({
  workspace,
  team,
  meId,
  myRole,
  children,
}: {
  workspace: Workspace;
  team: TeamMember[];
  meId: string | null;
  myRole: MemberRole | null;
  children: ReactNode;
}) {
  const me = team.find((m) => m.id === meId) ?? null;
  const role = myRole ?? me?.member_role ?? null;
  const isAdmin = role === "owner" || role === "admin";

  const value = useMemo<Identity>(
    () => ({ workspace, team, me, myRole: role, isAdmin, ready: true }),
    [workspace, team, me, role, isAdmin],
  );

  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function useIdentity(): Identity {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error("useIdentity must be used inside <IdentityProvider>");
  return ctx;
}

export function useWorkspace(): Workspace {
  return useIdentity().workspace;
}
