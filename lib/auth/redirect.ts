/**
 * Only allow same-origin relative paths after login.
 * Rejects protocol-relative (//evil.com) and backslash tricks.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/profile"): string {
  if (!next) return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//")) return fallback;
  if (trimmed.startsWith("/\\")) return fallback;
  if (trimmed.includes("://")) return fallback;
  if (trimmed.includes("\\")) return fallback;
  return trimmed;
}

export const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  cancelled: "Sign-in was cancelled — try again",
  expired: "That link expired — please sign in again",
  provider: "Google sign-in failed — try again",
  google_disabled:
    "Google sign-in isn’t enabled yet in Supabase. Open Authentication → Providers → Google, turn it on, and paste your Google Client ID and Secret.",
  access: "You're not on the crew yet",
  unverified: "That Google account's email isn't verified",
  exchange: "Sign-in didn't finish — please try again",
  default: "Something went wrong signing in — try again",
};

export function loginErrorMessage(code: string | null | undefined): string {
  if (!code) return LOGIN_ERROR_MESSAGES.default;
  return LOGIN_ERROR_MESSAGES[code] ?? LOGIN_ERROR_MESSAGES.default;
}
