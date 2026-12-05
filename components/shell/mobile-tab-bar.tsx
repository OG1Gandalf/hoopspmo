"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { isActive, NAV_ITEMS } from "./nav-items";

const tabClass = (active: boolean) =>
  cn(
    "flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[0.7rem] font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
    active ? "bg-ink text-ink-foreground" : "text-muted-foreground",
  );

export function MobileTabBar() {
  const pathname = usePathname();
  const tabs = NAV_ITEMS.filter((i) => i.mobile);
  const more = NAV_ITEMS.filter((i) => !i.mobile);
  const moreActive = more.some((i) => isActive(pathname, i.href));

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex gap-1 border-t border-border bg-card/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur md:hidden"
    >
      {tabs.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
            <item.icon className="size-5" aria-hidden />
            {item.label}
          </Link>
        );
      })}
      <DropdownMenu>
        <DropdownMenuTrigger className={tabClass(moreActive)}>
          <Ellipsis className="size-5" aria-hidden />
          More
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-52">
          {more.map((item) => (
            <DropdownMenuItem key={item.href} render={<Link href={item.href} />} className="gap-2.5 py-2.5">
              <item.icon className="size-4 text-muted-foreground" aria-hidden />
              {item.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
