import { Suspense, type ReactNode } from "react";
import { AppClient } from "@/components/providers/app-client";
import { SetupScreen } from "@/components/fun/setup-screen";
import { AppShell } from "@/components/shell/app-shell";
import { ShellSkeleton } from "@/components/shell/shell-skeleton";
import { getSessionProfile } from "@/lib/auth/session";
import { SetupError } from "@/lib/queries/errors";
import { getWorkspaceAndTeam } from "@/lib/queries/team";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <ShellLoader>{children}</ShellLoader>
    </Suspense>
  );
}

async function ShellLoader({ children }: { children: ReactNode }) {
  let loaded: Awaited<ReturnType<typeof getWorkspaceAndTeam>>;
  try {
    loaded = await getWorkspaceAndTeam();
  } catch (error) {
    if (error instanceof SetupError) return <SetupScreen kind={error.kind} detail={error.message} />;
    throw error;
  }

  const session = await getSessionProfile();

  return (
    <AppClient workspace={loaded.workspace} team={loaded.team} meId={session?.id ?? null}>
      <AppShell workspaceName={loaded.workspace.name}>{children}</AppShell>
    </AppClient>
  );
}
