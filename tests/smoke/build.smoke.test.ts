import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isTestLoginEnabled } from "@/lib/auth/test-login";

/**
 * Offline smoke checks that do not need Docker / local Supabase.
 * Tagged conceptually as @smoke for Phase 1 baseline when DB is unavailable.
 */
describe("@smoke offline gates", () => {
  it("production disables test login", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "production", HOOPS_ENABLE_TEST_LOGIN: "1" })).toBe(false);
  });

  it("migrations folder has auth + security migrations", () => {
    const dir = join(process.cwd(), "supabase/migrations");
    expect(existsSync(join(dir, "20261205160000_auth_google.sql"))).toBe(true);
    expect(existsSync(join(dir, "20261205170000_auth_security.sql"))).toBe(true);
  });

  it("package scripts include the required test entrypoints", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    for (const key of ["test", "test:unit", "test:db", "test:e2e", "test:smoke", "test:a11y", "test:all", "test:ci"]) {
      expect(pkg.scripts[key], key).toBeTruthy();
    }
  });
});
