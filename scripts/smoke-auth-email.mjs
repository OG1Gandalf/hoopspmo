#!/usr/bin/env node
/**
 * Live negative/positive matrix for email/password auth against Supabase.
 * Usage: node scripts/smoke-auth-email.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anon) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL / ANON_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(url, anon);
const stamp = Date.now();
const email = `hoops.auth.smoke+${stamp}@gmail.com`;
const password = "TestPass123!";
const results = [];

function pass(cond, name, detail = {}) {
  results.push({ ok: Boolean(cond), name, ...detail });
}

const { data: weak } = await supabase.rpc("register_with_email", {
  p_email: email,
  p_password: "short",
  p_mode: "open",
});
pass(weak?.error === "weak_password", "NEG weak password");

const { data: badEmail } = await supabase.rpc("register_with_email", {
  p_email: "nope",
  p_password: password,
  p_mode: "open",
});
pass(badEmail?.error === "invalid_email", "NEG invalid email");

const { data: created } = await supabase.rpc("register_with_email", {
  p_email: email,
  p_password: password,
  p_mode: "open",
});
pass(created?.ok === true, "POS register", { user: created?.user_id });

const { data: dup } = await supabase.rpc("register_with_email", {
  p_email: email,
  p_password: password,
  p_mode: "open",
});
pass(dup?.error === "email_taken", "NEG duplicate email");

const wrong = await supabase.auth.signInWithPassword({ email, password: "WrongPass999!" });
pass(Boolean(wrong.error) && !wrong.data.user, "NEG wrong password", { error: wrong.error?.message });

const ok1 = await supabase.auth.signInWithPassword({ email, password });
pass(Boolean(ok1.data.session), "POS sign-in", { user: ok1.data.user?.id });

await supabase.auth.signOut();
const ok2 = await supabase.auth.signInWithPassword({ email, password });
pass(Boolean(ok2.data.session), "POS recall after sign-out (password still works)");

await supabase.auth.signOut();
const spaced = await supabase.auth.signInWithPassword({ email: `  ${email}  `, password });
pass(Boolean(spaced.error), "NEG untrimmed email fails at GoTrue (app must normalize)");

const failed = results.filter((r) => !r.ok);
console.log(JSON.stringify({ email, results, failed: failed.length }, null, 2));
process.exit(failed.length ? 1 : 0);
