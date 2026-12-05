"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getBrowserSupabase } from "@/lib/supabase/browser";

export function TryDifferentAccount() {
  const [busy, setBusy] = useState(false);

  return (
    <Button
      className="w-full rounded-xl"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await getBrowserSupabase().auth.signOut();
        window.location.href = "/login";
      }}
    >
      {busy ? "Signing out…" : "Try a different Google account"}
    </Button>
  );
}
