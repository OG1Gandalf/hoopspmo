"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Supabase } from "./client";
import type { Database } from "./database.types";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./public-env";

let instance: Supabase | null = null;

/** Browser client with cookie-based sessions (PKCE). */
export function getBrowserSupabase(): Supabase {
  if (!instance) {
    instance = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return instance;
}
