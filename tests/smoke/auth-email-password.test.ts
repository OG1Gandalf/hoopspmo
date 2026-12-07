/**
 * Documents the auth matrix covered by the live RPC smoke harness.
 * Run the live matrix with: node scripts/smoke-auth-email.mjs (needs .env.local)
 */
import { describe, expect, it } from "vitest";
import { mapRegisterErrorForTest } from "@/app/actions/auth-errors";

describe("register error mapping", () => {
  it("maps known codes", () => {
    expect(mapRegisterErrorForTest("invalid_email")).toMatch(/valid email/i);
    expect(mapRegisterErrorForTest("weak_password")).toMatch(/8 characters/i);
    expect(mapRegisterErrorForTest("email_taken")).toMatch(/sign in/i);
    expect(mapRegisterErrorForTest("not_invited")).toMatch(/invite/i);
  });
});
