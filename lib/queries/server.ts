import "server-only";

import { createServerSupabase } from "@/lib/supabase/server";
import type { Supabase } from "@/lib/supabase/client";
import { SetupError } from "./errors";

export async function requireSupabase(): Promise<Supabase> {
  try {
    return await createServerSupabase();
  } catch {
    throw new SetupError("Supabase keys are missing from .env.local.", "env");
  }
}
