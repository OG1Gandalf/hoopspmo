/**
 * DB/E2E tests may use:
 * - local Supabase (127.0.0.1), or
 * - a dedicated *remote test* project when HOOPS_USE_REMOTE_TEST_DB=1
 *
 * Never the production/app project from .env.local.
 */

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

export function isLocalSupabaseUrl(raw: string | undefined | null): boolean {
  if (!raw) return false;
  try {
    const host = new URL(raw).hostname.toLowerCase();
    if (LOCAL_HOSTS.has(host)) return true;
    if (host.endsWith(".supabase.red") || host.endsWith(".supabase.internal")) return true;
    if (host === "kong" || host.endsWith(".local")) return true;
    return false;
  } catch {
    return false;
  }
}

export function supabaseHostname(raw: string | undefined | null): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export type TestDbMode = "local" | "remote_test";

export function resolveTestDbMode(env: Record<string, string | undefined> = process.env): TestDbMode | null {
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return null;
  if (isLocalSupabaseUrl(url)) return "local";
  if (env.HOOPS_USE_REMOTE_TEST_DB === "1") return "remote_test";
  return null;
}

/**
 * @param env Test env (usually from .env.test)
 * @param prodEnv Optional production/app env (usually from .env.local) — used to refuse the same host
 */
export function assertTestSupabase(
  env: Record<string, string | undefined> = process.env,
  prodEnv: Record<string, string | undefined> = {},
): void {
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const mode = resolveTestDbMode(env);

  if (!url || !mode) {
    throw new Error(
      `Refusing DB/E2E tests: need a local URL or HOOPS_USE_REMOTE_TEST_DB=1 with a dedicated test project. ` +
        `Got ${url ?? "missing URL"}. See docs/TEST_SUPABASE.md`,
    );
  }

  if (!env.SUPABASE_SERVICE_ROLE_KEY || !(env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
    throw new Error("Refusing: SUPABASE_SERVICE_ROLE_KEY and anon key are required in the test env.");
  }

  if (mode === "remote_test") {
    const testHost = supabaseHostname(url);
    const prodUrl = prodEnv.SUPABASE_URL || prodEnv.NEXT_PUBLIC_SUPABASE_URL;
    const prodHost = supabaseHostname(prodUrl);
    if (testHost && prodHost && testHost === prodHost) {
      throw new Error(
        `Refusing: test Supabase host (${testHost}) matches .env.local (app/prod). ` +
          `Create a separate free Supabase project for tests and put it only in .env.test.`,
      );
    }
    const expectedRef = env.HOOPS_TEST_SUPABASE_REF?.trim().toLowerCase();
    if (expectedRef && testHost && !testHost.startsWith(`${expectedRef}.`)) {
      throw new Error(
        `Refusing: HOOPS_TEST_SUPABASE_REF=${expectedRef} does not match host ${testHost}.`,
      );
    }
  }
}

/** @deprecated Use assertTestSupabase — kept for older imports */
export function assertLocalSupabase(
  env: Record<string, string | undefined> = process.env,
  prodEnv: Record<string, string | undefined> = {},
): void {
  assertTestSupabase(env, prodEnv);
}
