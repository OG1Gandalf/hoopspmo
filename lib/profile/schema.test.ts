import { describe, expect, it } from "vitest";
import { profileDetailsSchema, sanitizeText } from "./schema";

describe("sanitizeText", () => {
  it("strips HTML-ish tags and control chars", () => {
    expect(sanitizeText("  <b>Alex</b>  ")).toBe("Alex");
    expect(sanitizeText("Hi\u0000 there")).toBe("Hi there");
  });
});

describe("profileDetailsSchema", () => {
  const base = {
    fullName: "Alex Reed",
    roleTitle: "Editor",
    emojiStatus: "🎬 On shoot",
    bio: "Hello",
    phoneWhatsapp: "+919876543210",
    timezone: "Asia/Kolkata",
    workStart: "10:00",
    workEnd: "19:00",
  };

  it("accepts a valid profile", () => {
    const parsed = profileDetailsSchema.parse(base);
    expect(parsed.fullName).toBe("Alex Reed");
    expect(parsed.phoneWhatsapp).toBe("+919876543210");
  });

  it("rejects scripty names after sanitize if empty", () => {
    expect(profileDetailsSchema.safeParse({ ...base, fullName: "<script></script>" }).success).toBe(false);
  });

  it("rejects bad phone numbers", () => {
    expect(profileDetailsSchema.safeParse({ ...base, phoneWhatsapp: "9876543210" }).success).toBe(false);
    expect(profileDetailsSchema.safeParse({ ...base, phoneWhatsapp: "" }).success).toBe(true);
  });

  it("caps bio length", () => {
    expect(profileDetailsSchema.safeParse({ ...base, bio: "x".repeat(161) }).success).toBe(false);
  });
});
