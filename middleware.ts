import { type NextRequest, NextResponse } from "next/server";
import { ONBOARDING_COOKIE, onboardingCookieOptions } from "@/lib/auth/onboarding-cookie";
import { safeNextPath } from "@/lib/auth/redirect";
import { updateSession } from "@/lib/supabase/middleware";

const PUBLIC_PREFIXES = [
  "/login",
  "/reset-password",
  "/invite",
  "/not-invited",
  "/privacy",
  "/terms",
  "/auth/callback",
  "/api/test",
  "/api/webhooks",
  "/api/cron",
  "/dev/emails",
];

function isPublic(pathname: string) {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function middleware(request: NextRequest) {
  const { response, user, supabase } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/auth/callback")) {
    return response;
  }

  if (!user && !isPublic(pathname)) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    login.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(login);
  }

  if (user && (pathname === "/login" || pathname === "/")) {
    const dest = request.nextUrl.clone();
    dest.pathname = "/home";
    dest.search = "";
    return NextResponse.redirect(dest);
  }

  if (user && supabase && !isPublic(pathname)) {
    const cachedComplete = request.cookies.get(ONBOARDING_COOKIE)?.value === "1";

    // Fast path: already onboarded — skip the profiles round-trip.
    if (cachedComplete && pathname !== "/onboarding") {
      return response;
    }

    if (cachedComplete && pathname === "/onboarding") {
      const home = request.nextUrl.clone();
      home.pathname = safeNextPath(request.nextUrl.searchParams.get("next"));
      home.search = "";
      const redirect = NextResponse.redirect(home);
      redirect.cookies.set(ONBOARDING_COOKIE, "1", onboardingCookieOptions(true));
      return redirect;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarding_completed_at")
      .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
      .is("deleted_at", null)
      .maybeSingle();

    const completed = Boolean(profile?.onboarding_completed_at);

    if (pathname !== "/onboarding" && profile && !completed) {
      const onboarding = request.nextUrl.clone();
      onboarding.pathname = "/onboarding";
      onboarding.search = "";
      const redirect = NextResponse.redirect(onboarding);
      redirect.cookies.set(ONBOARDING_COOKIE, "", onboardingCookieOptions(false));
      return redirect;
    }

    if (pathname === "/onboarding" && completed) {
      const home = request.nextUrl.clone();
      home.pathname = safeNextPath(request.nextUrl.searchParams.get("next"));
      home.search = "";
      const redirect = NextResponse.redirect(home);
      redirect.cookies.set(ONBOARDING_COOKIE, "1", onboardingCookieOptions(true));
      return redirect;
    }

    if (completed) {
      response.cookies.set(ONBOARDING_COOKIE, "1", onboardingCookieOptions(true));
    }
  }

  if (!user) {
    response.cookies.set(ONBOARDING_COOKIE, "", onboardingCookieOptions(false));
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Skip static assets and Next internals.
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
