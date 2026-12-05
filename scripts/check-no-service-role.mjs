#!/usr/bin/env node
/**
 * Fail if the service-role key (or its env name) appears in client bundles.
 * Run after `next build`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), ".next");
const needles = ["SUPABASE_SERVICE_ROLE_KEY", "service_role"];

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path, out);
    else if (/\.(js|css|html|json|map)$/.test(name)) out.push(path);
  }
  return out;
}

if (!statSync(root, { throwIfNoEntry: false })?.isDirectory()) {
  console.error("No .next folder — run `npm run build` first.");
  process.exit(1);
}

// Client chunks live under .next/static; also scan server traces lightly for leaked env literals.
const targets = [...walk(join(root, "static")), ...walk(join(root, "server", "app"))].slice(0, 5000);

let hits = 0;
for (const file of targets) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  for (const needle of needles) {
    if (text.includes(needle)) {
      // server-only modules may mention the name in error strings — flag client static only hard-fail.
      if (file.includes(`${join(".next", "static")}`)) {
        console.error(`Found ${needle} in client bundle: ${file}`);
        hits += 1;
      }
    }
  }
}

if (hits > 0) {
  console.error(`Service-role leakage check failed (${hits} hit(s)).`);
  process.exit(1);
}

console.log("OK — no service-role key name in .next/static client bundles.");
