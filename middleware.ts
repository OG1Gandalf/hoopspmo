import { type NextRequest, NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth/redirect";
import { updateSession } from "@/lib/supabase/middleware";

const PUBLIC_PREFIXES = ["/login", "/not-invited", "/privacy", "/terms", "/auth/callback", "/api/test"];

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
    dest.pathname = "/profile";
    dest.search = "";
    return NextResponse.redirect(dest);
  }

  // Incomplete onboarding — keep people on /onboarding until finished.
  if (user && supabase && pathname !== "/onboarding" && !isPublic(pathname)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarding_completed_at")
      .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
      .is("deleted_at", null)
      .maybeSingle();
    if (profile && !profile.onboarding_completed_at) {
      const onboarding = request.nextUrl.clone();
      onboarding.pathname = "/onboarding";
      onboarding.search = "";
      return NextResponse.redirect(onboarding);
    }
  }

  if (user && pathname === "/onboarding" && supabase) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarding_completed_at")
      .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
      .is("deleted_at", null)
      .maybeSingle();
    if (profile?.onboarding_completed_at) {
      const home = request.nextUrl.clone();
      home.pathname = safeNextPath(request.nextUrl.searchParams.get("next"));
      home.search = "";
      return NextResponse.redirect(home);
    }
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Skip static assets and Next internals.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
