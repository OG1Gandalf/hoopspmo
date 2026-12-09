"use client";

import { Check, ChevronsUpDown, Users } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { switchWorkspace } from "@/app/actions/workspace";
import { useIdentity } from "@/components/identity/identity-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Global team/workspace switcher in the top nav so switching teams is always one click away. */
export function WorkspaceSwitcher() {
  const { workspace, myWorkspaces } = useIdentity();
  const [pending, startTransition] = useTransition();

  const onSwitch = async (workspaceId: string) => {
    if (workspaceId === workspace.id) return;
    const res = await switchWorkspace(workspaceId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    startTransition(() => {
      window.location.reload();
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={pending}
        aria-label={`Active team: ${workspace.name}. Switch team`}
        className={cn(
          "inline-flex h-9 max-w-[11rem] items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:max-w-[14rem] sm:text-sm",
          pending && "opacity-60",
        )}
      >
        <span className="truncate">{workspace.name}</span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Your teams ({myWorkspaces.length})
        </p>
        {myWorkspaces.map((ws) => {
          const active = ws.id === workspace.id;
          return (
            <DropdownMenuItem
              key={ws.id}
              onClick={() => void onSwitch(ws.id)}
              className="flex items-center gap-2 py-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{ws.name}</span>
                <span className="block text-[11px] capitalize text-muted-foreground">{ws.role}</span>
              </span>
              {active ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : null}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/team" />} className="gap-2 py-2">
          <Users className="size-4 text-muted-foreground" aria-hidden />
          Manage teams
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
