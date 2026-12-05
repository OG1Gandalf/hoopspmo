import type { LucideIcon } from "lucide-react";
import { Eye, Hand, Heart, PartyPopper, Smile, ThumbsUp } from "lucide-react";

export const REACTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "like", label: "Like", icon: ThumbsUp },
  { id: "love", label: "Love", icon: Heart },
  { id: "celebrate", label: "Celebrate", icon: PartyPopper },
  { id: "smile", label: "Smile", icon: Smile },
  { id: "support", label: "Support", icon: Hand },
  { id: "seen", label: "Seen", icon: Eye },
];
