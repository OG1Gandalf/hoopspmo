"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { MemberRole, TeamMember, Workspace } from "@/lib/types";

export type MyWorkspace = {
  id: string;
  name: string;
  role: MemberRole;
  joinedAt: string;
};

type Identity = {
  workspace: Workspace;
  team: TeamMember[];
  /** Signed-in profile (from Supabase Auth). */
  me: TeamMember | null;
  myRole: MemberRole | null;
  isAdmin: boolean;
  /** Workspace owner (create projects, manage templates & project admins). */
  isOwner: boolean;
  ready: boolean;
  /** Active teams the signed-in user belongs to (for switching without losing data). */
  myWorkspaces: MyWorkspace[];
};

const IdentityContext = createContext<Identity | null>(null);

export function IdentityProvider({
  workspace,
  team,
  meId,
  myRole,
  myWorkspaces,
  children,
}: {
  workspace: Workspace;
  team: TeamMember[];
  meId: string | null;
  myRole: MemberRole | null;
  myWorkspaces: MyWorkspace[];
  children: ReactNode;
}) {
  const me = team.find((m) => m.id === meId) ?? null;
  const role = myRole ?? me?.member_role ?? null;
  const isAdmin = role === "owner" || role === "admin";
  const isOwner = role === "owner";

  const value = useMemo<Identity>(
    () => ({ workspace, team, me, myRole: role, isAdmin, isOwner, ready: true, myWorkspaces }),
    [workspace, team, me, role, isAdmin, isOwner, myWorkspaces],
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
