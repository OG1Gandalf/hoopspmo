import type { LucideIcon } from "lucide-react";
import {
  Briefcase,
  CalendarDays,
  Camera,
  CircleDot,
  Clapperboard,
  Globe,
  ImageIcon,
  Layers,
  Megaphone,
  Palette,
  Paperclip,
  Meh,
  Moon,
  PenLine,
  Play,
  Scissors,
  Search,
  Smile,
  Thermometer,
  ThumbsUp,
  Timer,
  Video,
} from "lucide-react";
import type { Mood, Platform, StatusCategory, TaskPriority, TaskType } from "@/lib/types";
import { MOOD_KEYS } from "@/lib/types";

export const TASK_TYPES: Record<TaskType, { label: string; icon: LucideIcon }> = {
  reel: { label: "Reel", icon: Clapperboard },
  post: { label: "Post", icon: ImageIcon },
  carousel: { label: "Carousel", icon: Layers },
  story: { label: "Story", icon: Timer },
  ad_campaign: { label: "Ad Campaign", icon: Megaphone },
  shoot: { label: "Shoot", icon: Video },
  edit: { label: "Edit", icon: Scissors },
  design: { label: "Design", icon: Palette },
  copywriting: { label: "Copywriting", icon: PenLine },
  meeting: { label: "Meeting", icon: CalendarDays },
  admin: { label: "Admin", icon: Paperclip },
  other: { label: "Other", icon: CircleDot },
};

export const PRIORITIES: Record<TaskPriority, { label: string; dot: string }> = {
  urgent: { label: "Urgent", dot: "bg-hot" },
  high: { label: "High", dot: "bg-primary" },
  medium: { label: "Medium", dot: "bg-amber-400" },
  low: { label: "Low", dot: "bg-muted-foreground/40" },
};

/** Soft chip colours per workflow category (todo = sky, in progress = amber, review = pink, done = green). */
export const CATEGORY_CHIP: Record<StatusCategory, string> = {
  todo: "bg-todo/15 text-foreground ring-1 ring-todo/40",
  in_progress: "bg-progress/20 text-foreground ring-1 ring-progress/50",
  review: "bg-review/15 text-foreground ring-1 ring-review/40",
  done: "bg-done/15 text-foreground ring-1 ring-done/40",
};

export const MOODS: Record<Mood, { label: string; icon: LucideIcon }> = {
  great: { label: "Great", icon: Smile },
  good: { label: "Good", icon: ThumbsUp },
  ok: { label: "OK", icon: Meh },
  tired: { label: "Tired", icon: Moon },
  sick: { label: "Sick", icon: Thermometer },
};

export { MOOD_KEYS };

export const PLATFORMS: Record<Platform, { label: string; icon: LucideIcon }> = {
  instagram: { label: "Instagram", icon: Camera },
  facebook: { label: "Facebook", icon: ThumbsUp },
  youtube: { label: "YouTube", icon: Play },
  linkedin: { label: "LinkedIn", icon: Briefcase },
  google_ads: { label: "Google Ads", icon: Search },
  meta_ads: { label: "Meta Ads", icon: Megaphone },
  other: { label: "Other", icon: Globe },
};
