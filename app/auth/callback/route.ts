import { NextResponse } from "next/server";
import { admitSignedInUser } from "@/lib/auth/admit";
import { safeNextPath } from "@/lib/auth/redirect";
import { getSiteUrl } from "@/lib/env";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));
  const site = getSiteUrl();
  const errorDescription = url.searchParams.get("error_description") ?? url.searchParams.get("error");

  if (errorDescription) {
    const cancelled = /cancel|denied|access_denied/i.test(errorDescription);
    const codeName = cancelled ? "cancelled" : "provider";
    return NextResponse.redirect(`${site}/login?error=${codeName}`);
  }

  if (!code) {
    return NextResponse.redirect(`${site}/login?error=exchange`);
  }

  const supabase = await createServerSupabase();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    const expired = /expired|invalid/i.test(exchangeError.message);
    return NextResponse.redirect(`${site}/login?error=${expired ? "expired" : "exchange"}`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(`${site}/login?error=exchange`);
  }

  const admit = await admitSignedInUser(user);
  if (!admit.ok) {
    await supabase.auth.signOut();
    if (admit.reason === "unverified") {
      return NextResponse.redirect(`${site}/login?error=unverified`);
    }
    // Email goes in an HttpOnly cookie — never in the URL (PII).
    const res = NextResponse.redirect(`${site}/not-invited`);
    if (admit.email) {
      res.cookies.set("hoops_not_invited_email", admit.email, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/not-invited",
        maxAge: 60 * 10,
      });
    }
    return res;
  }

  if (admit.needsOnboarding) {
    return NextResponse.redirect(`${site}/onboarding`);
  }

  return NextResponse.redirect(`${site}${next}`);
}
