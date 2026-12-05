import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Load KEY=VAL into process.env without overriding existing keys (unless override). */
export function loadEnvFile(name, { override = false } = {}) {
  const path = resolve(process.cwd(), name);
  if (!existsSync(path)) return false;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = trimmed.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (override || process.env[key] == null) process.env[key] = val;
  }
  return true;
}
