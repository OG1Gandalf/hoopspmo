import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const TINTS = [
  "bg-violet-100 text-violet-800 dark:bg-violet-500/25 dark:text-violet-100",
  "bg-sky-100 text-sky-800 dark:bg-sky-500/25 dark:text-sky-100",
  "bg-pink-100 text-pink-800 dark:bg-pink-500/25 dark:text-pink-100",
  "bg-amber-100 text-amber-900 dark:bg-amber-500/25 dark:text-amber-100",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-100",
];

/** Stable pastel colour per person, derived from their id. */
function tintFor(id: string) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

type Props = {
  person: { id: string; full_name: string; avatar_url: string | null };
  size?: "sm" | "default" | "lg";
  className?: string;
};

export function PersonAvatar({ person, size = "default", className }: Props) {
  return (
    <Avatar size={size} className={className}>
      {person.avatar_url ? <AvatarImage src={person.avatar_url} alt="" /> : null}
      <AvatarFallback className={cn("font-semibold", tintFor(person.id))}>{initials(person.full_name)}</AvatarFallback>
    </Avatar>
  );
}
