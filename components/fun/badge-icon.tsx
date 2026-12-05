import {
  Award,
  CalendarCheck,
  Clapperboard,
  Flame,
  HandHeart,
  Moon,
  Rocket,
  Sunrise,
  ThumbsUp,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, { icon: LucideIcon; tone: string }> = {
  first_blood: { icon: Rocket, tone: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" },
  reel_machine: { icon: Clapperboard, tone: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300" },
  early_bird: { icon: Sunrise, tone: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" },
  streak_7: { icon: Flame, tone: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300" },
  streak_30: { icon: Flame, tone: "bg-orange-200 text-orange-700 dark:bg-orange-500/25 dark:text-orange-200" },
  streak_100: { icon: Flame, tone: "bg-red-200 text-red-700 dark:bg-red-500/25 dark:text-red-200" },
  zero_overdue: { icon: CalendarCheck, tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" },
  approval_ace: { icon: ThumbsUp, tone: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300" },
  night_owl: { icon: Moon, tone: "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" },
  team_player: { icon: HandHeart, tone: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300" },
};

const FALLBACK = { icon: Award, tone: "bg-muted text-muted-foreground" };

export function BadgeIcon({ code, locked, className }: { code: string; locked?: boolean; className?: string }) {
  const entry = ICONS[code] ?? FALLBACK;
  const Icon = entry.icon;
  const tone = locked ? "bg-muted text-muted-foreground/40" : entry.tone;
  return (
    <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full", tone, className)}>
      <Icon className="size-1/2" aria-hidden />
    </span>
  );
}
