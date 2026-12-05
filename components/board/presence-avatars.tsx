"use client";

import { PersonAvatar } from "@/components/identity/person-avatar";
import type { Viewer } from "@/lib/hooks/use-presence";

/** "Priya is here too" — stacked avatars of teammates viewing the same screen. */
export function PresenceAvatars({ viewers }: { viewers: Viewer[] }) {
  if (viewers.length === 0) return null;
  const names = viewers.map((v) => v.name.split(" ")[0]).join(", ");
  return (
    <div className="flex items-center gap-1.5" title={`${names} ${viewers.length === 1 ? "is" : "are"} here too`}>
      <div className="flex -space-x-2">
        {viewers.slice(0, 4).map((v) => (
          <PersonAvatar
            key={v.id}
            person={{ id: v.id, full_name: v.name, avatar_url: v.avatarUrl }}
            size="sm"
            className="ring-2 ring-background"
          />
        ))}
      </div>
      <span className="hidden text-xs font-semibold text-muted-foreground sm:inline">here now</span>
    </div>
  );
}
