import {
  Activity,
  ChartColumn,
  CalendarDays,
  FolderKanban,
  ListTodo,
  MessagesSquare,
  Rocket,
  Settings,
  SquareKanban,
  Sun,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Icon tint, so the sidebar is colourful but still scannable. */
  tint: string;
  /** Shown in the mobile bottom bar; everything else goes under "More". */
  mobile?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/home", label: "My Day", icon: Sun, tint: "text-amber-500", mobile: true },
  { href: "/board", label: "Board", icon: SquareKanban, tint: "text-violet-500", mobile: true },
  { href: "/projects", label: "Projects", icon: FolderKanban, tint: "text-teal-500" },
  { href: "/backlog", label: "Backlog", icon: ListTodo, tint: "text-sky-500" },
  { href: "/cycles", label: "Weekly Cycle", icon: Rocket, tint: "text-pink-500" },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, tint: "text-emerald-500", mobile: true },
  { href: "/standups", label: "Standups", icon: MessagesSquare, tint: "text-orange-500", mobile: true },
  { href: "/time", label: "Time", icon: Timer, tint: "text-cyan-500" },
  { href: "/reports", label: "Reports", icon: ChartColumn, tint: "text-fuchsia-500" },
  { href: "/team", label: "Team", icon: Users, tint: "text-indigo-500" },
  { href: "/activity", label: "Activity", icon: Activity, tint: "text-rose-500" },
  { href: "/settings", label: "Settings", icon: Settings, tint: "text-slate-500" },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
