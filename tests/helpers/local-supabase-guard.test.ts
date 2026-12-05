import { describe, expect, it } from "vitest";
import {
  assertTestSupabase,
  isLocalSupabaseUrl,
  resolveTestDbMode,
} from "./local-supabase-guard";

describe("test supabase guard", () => {
  it("accepts loopback URLs as local", () => {
    expect(isLocalSupabaseUrl("http://127.0.0.1:54321")).toBe(true);
    expect(resolveTestDbMode({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" })).toBe("local");
  });

  it("rejects hosted URL without remote-test flag", () => {
    expect(isLocalSupabaseUrl("https://abc.supabase.co")).toBe(false);
    expect(
      resolveTestDbMode({ NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" }),
    ).toBeNull();
  });

  it("allows dedicated remote test project when flagged", () => {
    expect(
      resolveTestDbMode({
        NEXT_PUBLIC_SUPABASE_URL: "https://testproj.supabase.co",
        HOOPS_USE_REMOTE_TEST_DB: "1",
      }),
    ).toBe("remote_test");
  });

  it("refuses when test host equals prod host", () => {
    expect(() =>
      assertTestSupabase(
        {
          NEXT_PUBLIC_SUPABASE_URL: "https://same.supabase.co",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
          SUPABASE_SERVICE_ROLE_KEY: "service",
          HOOPS_USE_REMOTE_TEST_DB: "1",
        },
        { NEXT_PUBLIC_SUPABASE_URL: "https://same.supabase.co" },
      ),
    ).toThrow(/matches \.env\.local/);
  });

  it("allows remote test when hosts differ", () => {
    expect(() =>
      assertTestSupabase(
        {
          NEXT_PUBLIC_SUPABASE_URL: "https://hoops-test.supabase.co",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
          SUPABASE_SERVICE_ROLE_KEY: "service",
          HOOPS_USE_REMOTE_TEST_DB: "1",
          HOOPS_TEST_SUPABASE_REF: "hoops-test",
        },
        { NEXT_PUBLIC_SUPABASE_URL: "https://prodproj.supabase.co" },
      ),
    ).not.toThrow();
  });

  it("enforces HOOPS_TEST_SUPABASE_REF when set", () => {
    expect(() =>
      assertTestSupabase(
        {
          NEXT_PUBLIC_SUPABASE_URL: "https://other.supabase.co",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
          SUPABASE_SERVICE_ROLE_KEY: "service",
          HOOPS_USE_REMOTE_TEST_DB: "1",
          HOOPS_TEST_SUPABASE_REF: "hoops-test",
        },
        { NEXT_PUBLIC_SUPABASE_URL: "https://prodproj.supabase.co" },
      ),
    ).toThrow(/HOOPS_TEST_SUPABASE_REF/);
  });
});
