"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Supabase } from "./client";
import type { Database } from "./database.types";

let instance: Supabase | null = null;

/** Browser client with cookie-based sessions (PKCE). */
export function getBrowserSupabase(): Supabase {
  if (!instance) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error("Supabase keys are missing from .env.local.");
    instance = createBrowserClient<Database>(url, key);
  }
  return instance;
}
