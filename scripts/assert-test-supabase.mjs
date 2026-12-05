#!/usr/bin/env node
import { loadEnvFile } from "./load-env-file.mjs";

// Prod/app env first (for comparison only — do not prefer its URL for tests)
loadEnvFile(".env.local");
const prodUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const prodHost = (() => {
  try {
    return prodUrl ? new URL(prodUrl).hostname.toLowerCase() : null;
  } catch {
    return null;
  }
})();

// Clear supabase keys so .env.test wins for the test run
for (const k of [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
]) {
  delete process.env[k];
}

const hasTestEnv = loadEnvFile(".env.test", { override: true });
if (!hasTestEnv) {
  console.error("Missing .env.test — copy .env.test.example and fill with your *test* project keys.");
  console.error("See docs/TEST_SUPABASE.md");
  process.exit(1);
}

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
let host = null;
try {
  host = url ? new URL(url).hostname.toLowerCase() : null;
} catch {
  host = null;
}

const local = host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
const remoteOk = process.env.HOOPS_USE_REMOTE_TEST_DB === "1";

if (!url || (!local && !remoteOk)) {
  console.error(
    `Refusing: need local Supabase or HOOPS_USE_REMOTE_TEST_DB=1 (got ${url ?? "missing"}).\n` +
      `See docs/TEST_SUPABASE.md`,
  );
  process.exit(1);
}

if (!local && host && prodHost && host === prodHost) {
  console.error(
    `Refusing: .env.test points at the same host as .env.local (${host}).\n` +
      `Create a separate Supabase project for tests.`,
  );
  process.exit(1);
}

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Refusing: SUPABASE_SERVICE_ROLE_KEY missing in .env.test");
  process.exit(1);
}

console.log(`OK — test Supabase (${local ? "local" : "remote test"}): ${host}`);
