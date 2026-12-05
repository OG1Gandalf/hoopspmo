import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { assertTestSupabase } from "../helpers/local-supabase-guard";
import { ensureWorkspaceMembers } from "../fixtures/admin";

function parseEnvFile(name: string): Record<string, string> {
  const path = resolve(process.cwd(), name);
  const out: Record<string, string> = {};
  if (!existsSync(path)) return out;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = trimmed.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[m[1]] = val;
  }
  return out;
}

export default async function globalSetup() {
  const prod = parseEnvFile(".env.local");
  const test = parseEnvFile(".env.test");
  if (!Object.keys(test).length) {
    throw new Error("Missing .env.test — see docs/TEST_SUPABASE.md");
  }

  // Prefer test env for the process so fixtures and the Next webServer inherit it.
  for (const [k, v] of Object.entries(test)) {
    process.env[k] = v;
  }

  assertTestSupabase(process.env, prod);
  await ensureWorkspaceMembers();
}
