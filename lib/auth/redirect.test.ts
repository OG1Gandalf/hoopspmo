import { describe, expect, it } from "vitest";
import { loginErrorMessage, safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("returns fallback for empty values", () => {
    expect(safeNextPath(null)).toBe("/home");
    expect(safeNextPath(undefined)).toBe("/home");
    expect(safeNextPath("")).toBe("/home");
    expect(safeNextPath("   ")).toBe("/home");
  });

  it("allows same-origin relative paths", () => {
    expect(safeNextPath("/board")).toBe("/board");
    expect(safeNextPath("/task/ABC-1?tab=activity")).toBe("/task/ABC-1?tab=activity");
    expect(safeNextPath("/home", "/board")).toBe("/home");
  });

  it("rejects open redirects", () => {
    expect(safeNextPath("//evil.com")).toBe("/home");
    expect(safeNextPath("/\\evil.com")).toBe("/home");
    expect(safeNextPath("https://evil.com")).toBe("/home");
    expect(safeNextPath("/board://x")).toBe("/home");
    expect(safeNextPath("board")).toBe("/home");
    expect(safeNextPath("\\board")).toBe("/home");
  });
});

describe("loginErrorMessage", () => {
  it("maps known codes and falls back", () => {
    expect(loginErrorMessage("cancelled")).toMatch(/cancelled/i);
    expect(loginErrorMessage("nope")).toMatch(/something went wrong/i);
    expect(loginErrorMessage(null)).toMatch(/something went wrong/i);
  });
});
