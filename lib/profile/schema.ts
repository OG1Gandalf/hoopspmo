import { z } from "zod";

/** Strip tags / control chars before storing display text. */
export function sanitizeText(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim();
}

function blankToNull(value: string | null | undefined): string | null {
  if (value == null) return null;
  const cleaned = sanitizeText(String(value));
  return cleaned === "" ? null : cleaned;
}

export const profileDetailsSchema = z.object({
  fullName: z
    .string()
    .transform((v) => sanitizeText(v))
    .refine((v) => v.length > 0, "Name is required")
    .refine((v) => v.length <= 80, "Name is too long"),
  roleTitle: z
    .union([z.string(), z.null()])
    .transform(blankToNull)
    .refine((v) => v === null || v.length <= 60, "Role title is too long"),
  emojiStatus: z
    .union([z.string(), z.null()])
    .transform(blankToNull)
    .refine((v) => v === null || v.length <= 40, "Status is too long"),
  bio: z
    .union([z.string(), z.null()])
    .transform(blankToNull)
    .refine((v) => v === null || v.length <= 160, "Bio is 160 characters max"),
  phoneWhatsapp: z
    .union([z.string(), z.null()])
    .transform((v) => {
      if (v == null) return null;
      const t = String(v).trim();
      return t === "" ? null : t;
    })
    .refine((v) => v === null || /^\+[1-9]\d{7,14}$/.test(v), {
      message: "Use international format, e.g. +919876543210",
    }),
  timezone: z.string().min(1).max(64),
  workStart: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  workEnd: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
});

export type ProfileDetailsInput = {
  fullName: string;
  roleTitle: string | null;
  emojiStatus: string | null;
  bio: string | null;
  phoneWhatsapp: string | null;
  timezone: string;
  workStart: string;
  workEnd: string;
};

export const STATUS_OPTIONS = [
  "🎬 On shoot",
  "✍️ Writing",
  "🎨 Designing",
  "📞 In meetings",
  "🌴 Away",
  "🔥 Crushing it",
  "☕ Coffee break",
  "🎧 Deep work",
] as const;

export const NOTIFICATION_TYPES = [
  { key: "mentions", label: "Mentions" },
  { key: "assignments", label: "Task assigned to me" },
  { key: "nudges", label: "Standup nudges" },
  { key: "standup_reminder", label: "Standup reminder" },
  { key: "badges", label: "Badge unlocks" },
] as const;

export const NOTIFICATION_CHANNELS = [
  { key: "in_app", label: "In-app" },
  { key: "email", label: "Email" },
  { key: "whatsapp", label: "WhatsApp" },
] as const;

export type NotificationPrefs = {
  [type: string]: { in_app?: boolean; email?: boolean; whatsapp?: boolean };
};

export function defaultNotificationPrefs(): NotificationPrefs {
  const prefs: NotificationPrefs = {};
  for (const t of NOTIFICATION_TYPES) {
    prefs[t.key] = { in_app: true, email: false, whatsapp: false };
  }
  return prefs;
}

export function parseNotificationPrefs(raw: unknown): NotificationPrefs {
  const base = defaultNotificationPrefs();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const obj = raw as Record<string, unknown>;
  for (const t of NOTIFICATION_TYPES) {
    const row = obj[t.key];
    if (row && typeof row === "object" && !Array.isArray(row)) {
      const r = row as Record<string, unknown>;
      base[t.key] = {
        in_app: r.in_app !== false,
        email: Boolean(r.email),
        whatsapp: Boolean(r.whatsapp),
      };
    }
  }
  return base;
}

/** Common IANA zones (searchable in the UI). */
export const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
] as const;
