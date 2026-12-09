"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, Menu, Search, Settings } from "lucide-react";
import { toast } from "sonner";
import { openCommandPalette } from "@/components/command/command-palette";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TimerChip } from "@/components/time/timer-chip";
import { cn } from "@/lib/utils";
import { IdentitySwitcher } from "./identity-switcher";
import { Logo } from "./logo";
import { isActive, NAV_ITEMS } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";
import { WorkspaceSwitcher } from "./workspace-switcher";

/** White round icon button, as in the reference dashboard. */
export const circleButton =
  "grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-[1.1rem]";

const MAIN_TABS = 6;

/** Top navigation: logo on the left, text tabs in the middle, round icon buttons on the right. */
export function TopNav() {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((i) => i.href !== "/settings");
  const tabs = items.slice(0, MAIN_TABS);
  const more = items.slice(MAIN_TABS);
  const moreActive = more.some((i) => isActive(pathname, i.href));

  return (
    <header className="sticky top-0 z-30 bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-[4.5rem] w-full max-w-[1800px] items-center gap-3 px-4 md:px-8">
        <div className="flex flex-1 items-center gap-2.5 min-w-0">
          <Link href="/home" aria-label="Hoops home" className="shrink-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Logo />
          </Link>
          <WorkspaceSwitcher />
        </div>

        <nav aria-label="Main" className="hidden items-center gap-1 xl:flex">
          {tabs.map((item) => (
            <TabLink key={item.href} href={item.href} active={isActive(pathname, item.href)}>
              {item.label}
            </TabLink>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                "inline-flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                moreActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              More <ChevronDown className="size-3.5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-48">
              {more.map((item) => (
                <DropdownMenuItem key={item.href} render={<Link href={item.href} />} className="gap-2.5 py-2">
                  <item.icon className="size-4 text-muted-foreground" aria-hidden />
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        <div className="flex flex-1 items-center justify-end gap-2">
          <TimerChip />
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(circleButton, "hidden md:grid xl:hidden")} aria-label="Menu">
              <Menu />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {items.map((item) => (
                <DropdownMenuItem key={item.href} render={<Link href={item.href} />} className="gap-2.5 py-2">
                  <item.icon className="size-4 text-muted-foreground" aria-hidden />
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <IconTip label="Search or jump to… (⌘K)">
            <button type="button" aria-label="Search or jump to…" onClick={openCommandPalette} className={circleButton}>
              <Search />
            </button>
          </IconTip>
          <IconTip label="Settings" className="hidden md:block">
            <Link href="/settings" aria-label="Settings" className={circleButton}>
              <Settings />
            </Link>
          </IconTip>
          <IconTip label="Notifications">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => toast("Notifications arrive in a later phase")}
              className={circleButton}
            >
              <Bell />
            </button>
          </IconTip>
          <ThemeToggle />
          <IdentitySwitcher />
        </div>
      </div>
    </header>
  );
}

function TabLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
      {active ? <span aria-hidden className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-primary" /> : null}
    </Link>
  );
}

function IconTip({ label, className, children }: { label: string; className?: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className={cn("inline-flex", className)} />}>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
