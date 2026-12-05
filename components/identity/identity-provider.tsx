"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { TeamMember, Workspace } from "@/lib/types";

type Identity = {
  workspace: Workspace;
  team: TeamMember[];
  /** Signed-in profile (from Supabase Auth). */
  me: TeamMember | null;
  ready: boolean;
};

const IdentityContext = createContext<Identity | null>(null);

export function IdentityProvider({
  workspace,
  team,
  meId,
  children,
}: {
  workspace: Workspace;
  team: TeamMember[];
  meId: string | null;
  children: ReactNode;
}) {
  const me = team.find((m) => m.id === meId) ?? null;

  const value = useMemo<Identity>(
    () => ({ workspace, team, me, ready: true }),
    [workspace, team, me],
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
