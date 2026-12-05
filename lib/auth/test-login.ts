/**
 * Test-only login gate.
 * Next.js forces NODE_ENV to "development" | "production" for next dev/start,
 * so the harness may set HOOPS_ENABLE_TEST_LOGIN=1 outside production.
 * Production builds always refuse.
 */
export function isTestLoginEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === "production") return false;
  return env.NODE_ENV === "test" || env.HOOPS_ENABLE_TEST_LOGIN === "1";
}
