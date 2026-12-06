/** Short-lived client cookie so middleware can skip the onboarding profile round-trip. */
export const ONBOARDING_COOKIE = "hoops_onboarding";
export const ONBOARDING_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export function onboardingCookieOptions(completed: boolean) {
  return {
    path: "/",
    sameSite: "lax" as const,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: completed ? ONBOARDING_COOKIE_MAX_AGE : 0,
  };
}
