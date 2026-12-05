"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Settings, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { getBrowserSupabase } from "@/lib/supabase/browser";

export function IdentitySwitcher() {
  const { me, ready } = useIdentity();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (!ready || !me) return <Skeleton className="size-10 rounded-full" />;

  const signOut = async (scope: "local" | "global") => {
    setBusy(true);
    await getBrowserSupabase().auth.signOut({ scope });
    router.replace("/login");
    router.refresh();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" className="h-10 gap-2 rounded-full px-0.5 sm:pr-3" aria-label="Account menu" />
        }
      >
        <PersonAvatar person={me} className="size-10" />
        <span className="hidden min-w-0 text-left leading-tight lg:block">
          <span className="block truncate text-sm font-semibold">{me.full_name.split(" ")[0]}</span>
          <span className="block truncate text-xs text-muted-foreground">{me.emoji_status ?? me.role_title}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem render={<Link href="/profile" />}>
          <UserRound /> My profile
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/settings" />}>
          <Settings /> Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={busy} onClick={() => void signOut("local")}>
          <LogOut /> Sign out
        </DropdownMenuItem>
        <DropdownMenuItem disabled={busy} onClick={() => void signOut("global")}>
          <LogOut /> Sign out of all devices
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
