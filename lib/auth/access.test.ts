import { describe, expect, it } from "vitest";
import { checkAccess } from "./access";

const base = {
  email: "alex@agency.com",
  emailVerified: true,
  mode: "invite_only" as const,
  adminEmails: ["admin@agency.com"],
  isActiveMember: false,
  hasPendingInvite: false,
  workspaceExists: true,
};

describe("checkAccess", () => {
  it("requires email and verification", () => {
    expect(checkAccess({ ...base, email: null }).reason).toBe("no_email");
    expect(checkAccess({ ...base, emailVerified: false }).reason).toBe("unverified");
  });

  it("admits active members", () => {
    expect(checkAccess({ ...base, isActiveMember: true })).toEqual({
      ok: true,
      reason: "member",
    });
  });

  it("admits pending invites in invite_only mode", () => {
    expect(checkAccess({ ...base, hasPendingInvite: true })).toEqual({
      ok: true,
      reason: "invite",
    });
  });

  it("admits anyone in open mode", () => {
    expect(checkAccess({ ...base, mode: "open" })).toEqual({ ok: true, reason: "open" });
  });

  it("allows admin bootstrap when no workspace exists", () => {
    expect(
      checkAccess({
        ...base,
        email: "admin@agency.com",
        workspaceExists: false,
      }),
    ).toEqual({ ok: true, reason: "admin_bootstrap" });
  });

  it("rejects strangers in invite_only", () => {
    expect(checkAccess(base)).toEqual({ ok: false, reason: "not_invited" });
  });

  it("treats mixed-case emails as the same address", () => {
    expect(
      checkAccess({
        ...base,
        email: "Admin@Agency.COM",
        workspaceExists: false,
      }),
    ).toEqual({ ok: true, reason: "admin_bootstrap" });
  });

  it("rejects a revoked invite (no pending invite row)", () => {
    expect(
      checkAccess({
        ...base,
        hasPendingInvite: false,
        isActiveMember: false,
      }),
    ).toEqual({ ok: false, reason: "not_invited" });
  });

  it("does not let a non-admin bootstrap when a workspace already exists", () => {
    expect(
      checkAccess({
        ...base,
        email: "admin@agency.com",
        workspaceExists: true,
        hasPendingInvite: false,
      }),
    ).toEqual({ ok: false, reason: "not_invited" });
  });
});

