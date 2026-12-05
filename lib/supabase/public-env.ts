/**
 * Public Supabase client config.
 * Hardcoded fallbacks keep Vercel builds working when dashboard env vars are
 * missing or set to empty (empty overrides .env.production).
 * Safe to ship — these are the same values the browser bundle needs.
 */
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  "https://zomfvmnuujqxwwtumfss.supabase.co";

export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  "sb_publishable_Ca6jcqbmVxbvMHO2ZIbjvA_IF7GyL9V";
