"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { confettiBurst, playSound } from "@/lib/fun";
import { useBadges } from "@/lib/hooks/use-badges";
import { BadgeIcon } from "./badge-icon";

const SEEN_EVENT = "hoops:badges-seen";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SEEN_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SEEN_EVENT, onChange);
  };
}

function writeSeen(key: string, ids: string[]) {
  window.localStorage.setItem(key, JSON.stringify(ids));
  window.dispatchEvent(new Event(SEEN_EVENT));
}

/** Shows a "badge unlocked" moment the first time this browser sees a newly earned badge. */
export function BadgeWatcher() {
  const { me } = useIdentity();
  const { byUser, badgeById, ready } = useBadges();
  const storageKey = `hoops.badges-seen.${me?.id ?? "none"}`;
  const stored = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(storageKey),
    () => "[]",
  );

  const mine = useMemo(() => (me ? (byUser.get(me.id) ?? []) : []), [byUser, me]);
  const seen = new Set<string>(stored ? (JSON.parse(stored) as string[]) : []);
  const next = stored === null ? undefined : mine.find((e) => !seen.has(e.badgeId));
  const badge = next ? badgeById.get(next.badgeId) : undefined;

  // First visit on this browser: everything already earned counts as seen.
  useEffect(() => {
    if (ready && me && stored === null) writeSeen(storageKey, mine.map((e) => e.badgeId));
  }, [ready, me, stored, storageKey, mine]);

  useEffect(() => {
    if (!badge) return;
    void confettiBurst();
    playSound("badge");
  }, [badge]);

  const dismiss = () => {
    if (next) writeSeen(storageKey, [...seen, next.badgeId]);
  };

  return (
    <Dialog open={Boolean(badge)} onOpenChange={(open) => !open && dismiss()}>
      <DialogContent className="sm:max-w-sm">
        {badge ? (
          <>
            <div className="flex justify-center pt-2">
              <BadgeIcon code={badge.code} className="size-20" />
            </div>
            <DialogHeader className="items-center text-center">
              <DialogTitle>Badge unlocked: {badge.name}</DialogTitle>
              <DialogDescription>{badge.description}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button className="w-full" onClick={dismiss}>
                Nice
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
