import { describe, expect, it } from "vitest";
import { isTestLoginEnabled } from "./test-login";

describe("isTestLoginEnabled", () => {
  it("is enabled when NODE_ENV is test", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "test" })).toBe(true);
  });

  it("is off in production even with harness flag", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "production", HOOPS_ENABLE_TEST_LOGIN: "1" })).toBe(false);
  });

  it("is off in development without harness flag", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "development" })).toBe(false);
  });

  it("is on in development with harness flag", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "development", HOOPS_ENABLE_TEST_LOGIN: "1" })).toBe(true);
  });
});
