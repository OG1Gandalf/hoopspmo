"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/components/identity/identity-provider";
import { nowInTimeZone } from "@/lib/utils/dates";

/** Today's date (YYYY-MM-DD) in the workspace timezone; rolls over at midnight. */
export function useToday(): string {
  const { timezone } = useWorkspace();
  const [today, setToday] = useState(() => nowInTimeZone(timezone).today);

  useEffect(() => {
    const tick = () => setToday(nowInTimeZone(timezone).today);
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [timezone]);

  return today;
}
