"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, type ReactNode } from "react";
import { GlobalShortcuts } from "@/components/command/global-shortcuts";
import { BadgeWatcher } from "@/components/fun/badge-watcher";
import { IdentityProvider } from "@/components/identity/identity-provider";
import { NewTaskProvider } from "@/components/task/new-task-provider";
import { TimerProvider } from "@/components/time/timer-provider";
import { setSoundsEnabled } from "@/lib/fun";
import { useRealtimeSync } from "@/lib/hooks/use-realtime-sync";
import { readPrefs } from "@/lib/settings";
import type { MemberRole, TeamMember, Workspace } from "@/lib/types";
import { QueryProvider } from "./query-provider";

const TaskDrawer = dynamic(
  () => import("@/components/task/task-drawer").then((m) => m.TaskDrawer),
  { ssr: false },
);
const CommandPalette = dynamic(
  () => import("@/components/command/command-palette").then((m) => m.CommandPalette),
  { ssr: false },
);
const XpFloater = dynamic(
  () => import("@/components/fun/xp-floater").then((m) => m.XpFloater),
  { ssr: false },
);

function RealtimeMount() {
  useRealtimeSync();
  return null;
}

/** Everything interactive that wraps the app: data cache, identity, realtime, drawer, palette. */
export function AppClient({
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
  const soundsOn = readPrefs(workspace.settings).soundsEnabled;
  useEffect(() => setSoundsEnabled(soundsOn), [soundsOn]);

  return (
    <QueryProvider>
      <IdentityProvider workspace={workspace} team={team} meId={meId} myRole={myRole}>
        <NewTaskProvider>
          <TimerProvider>
            <RealtimeMount />
            {children}
            <Suspense fallback={null}>
              <TaskDrawer />
              <CommandPalette />
            </Suspense>
            <GlobalShortcuts />
            <XpFloater />
            <BadgeWatcher />
          </TimerProvider>
        </NewTaskProvider>
      </IdentityProvider>
    </QueryProvider>
  );
}
