import { Check, Clock } from "lucide-react";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TeamMember } from "@/lib/queries/team";

export function TeamPulse({ team, standupUserIds }: { team: TeamMember[]; standupUserIds: string[] }) {
  const posted = new Set(standupUserIds);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-extrabold">Team pulse</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {team.map((member) => {
            const hasPosted = posted.has(member.id);
            return (
              <li key={member.id} className="flex items-center gap-3">
                <PersonAvatar person={member} />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-sm font-semibold">{member.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">{member.emoji_status ?? member.role_title}</p>
                </div>
                {hasPosted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-done/15 px-2 py-1 text-xs font-semibold ring-1 ring-done/40">
                    <Check className="size-3" aria-hidden /> Standup
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">
                    <Clock className="size-3" aria-hidden /> Waiting
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
