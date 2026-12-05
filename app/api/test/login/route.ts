import { NextResponse } from "next/server";
import { admitSignedInUser } from "@/lib/auth/admit";
import { isTestLoginEnabled } from "@/lib/auth/test-login";
import { createServiceSupabase, createServerSupabase } from "@/lib/supabase/server";

/**
 * Test-only: create a session for a fabricated Google-like user.
 * Disabled in production. Requires HOOPS_ENABLE_TEST_LOGIN=1 under next dev,
 * or NODE_ENV=test.
 */
export async function POST(request: Request) {
  if (!isTestLoginEnabled()) {
    return new NextResponse("Not found", { status: 404 });
  }

  let body: {
    email?: string;
    fullName?: string;
    avatarUrl?: string;
    emailVerified?: boolean;
    skipAdmit?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();
  if (!email) return NextResponse.json({ error: "email_required" }, { status: 400 });

  const service = createServiceSupabase();
  const password = `test-${email}-${Date.now()}`;

  const created = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: body.emailVerified !== false,
    user_metadata: {
      full_name: body.fullName ?? "Test User",
      name: body.fullName ?? "Test User",
      avatar_url: body.avatarUrl ?? null,
      picture: body.avatarUrl ?? null,
      email_verified: body.emailVerified !== false,
    },
    app_metadata: { provider: "google", providers: ["google"] },
  });

  if (created.error || !created.data.user) {
    const list = await service.auth.admin.listUsers({ page: 1, perPage: 200 });
    const existing = list.data.users.find((u) => u.email?.toLowerCase() === email);
    if (!existing) {
      return NextResponse.json({ error: created.error?.message ?? "create_failed" }, { status: 500 });
    }
    await service.auth.admin.updateUserById(existing.id, {
      password,
      user_metadata: {
        full_name: body.fullName ?? existing.user_metadata?.full_name ?? "Test User",
        avatar_url: body.avatarUrl ?? existing.user_metadata?.avatar_url ?? null,
        email_verified: body.emailVerified !== false,
      },
    });
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session || !data.user) {
    return NextResponse.json({ error: error?.message ?? "sign_in_failed" }, { status: 500 });
  }

  if (!body.skipAdmit) {
    const admit = await admitSignedInUser(data.user);
    if (!admit.ok) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { ok: false, reason: admit.reason, email: admit.email },
        { status: 403 },
      );
    }
    return NextResponse.json({
      ok: true,
      userId: data.user.id,
      email: data.user.email,
      profileId: admit.profileId,
      needsOnboarding: admit.needsOnboarding,
    });
  }

  return NextResponse.json({
    ok: true,
    userId: data.user.id,
    email: data.user.email,
  });
}
