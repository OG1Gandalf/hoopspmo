"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { CommandPalette } from "@/components/command/command-palette";
import { GlobalShortcuts } from "@/components/command/global-shortcuts";
import { BadgeWatcher } from "@/components/fun/badge-watcher";
import { XpFloater } from "@/components/fun/xp-floater";
import { IdentityProvider } from "@/components/identity/identity-provider";
import { NewTaskProvider } from "@/components/task/new-task-provider";
import { TaskDrawer } from "@/components/task/task-drawer";
import { TimerProvider } from "@/components/time/timer-provider";
import { setSoundsEnabled } from "@/lib/fun";
import { useRealtimeSync } from "@/lib/hooks/use-realtime-sync";
import { readPrefs } from "@/lib/settings";
import type { TeamMember, Workspace } from "@/lib/types";
import { QueryProvider } from "./query-provider";

function RealtimeMount() {
  useRealtimeSync();
  return null;
}

/** Everything interactive that wraps the app: data cache, identity, realtime, drawer, palette. */
export function AppClient({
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
  const soundsOn = readPrefs(workspace.settings).soundsEnabled;
  useEffect(() => setSoundsEnabled(soundsOn), [soundsOn]);

  return (
    <QueryProvider>
      <IdentityProvider workspace={workspace} team={team} meId={meId}>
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
