"use server";

import { redirect } from "next/navigation";
import { mapRegisterErrorForTest } from "@/app/actions/auth-errors";
import { getAuthMode } from "@/lib/env";
import { createServerSupabase } from "@/lib/supabase/server";

export type AuthFormState = {
  ok: boolean;
  error?: string;
  message?: string;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function mapRegisterError(code: string | undefined): string {
  return mapRegisterErrorForTest(code);
}

export async function registerWithEmail(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/home");

  if (!email || !password) {
    return { ok: false, error: "Email and password are required." };
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("register_with_email", {
    p_email: email,
    p_password: password,
    p_mode: getAuthMode(),
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const payload = data as { ok?: boolean; error?: string } | null;
  if (!payload?.ok) {
    return { ok: false, error: mapRegisterError(payload?.error) };
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    // Account exists; ask them to sign in rather than leaving a confusing auth error.
    return {
      ok: false,
      error: "Account created, but sign-in failed. Use Sign in with the same email and password.",
    };
  }

  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/home");
}

export async function signInWithEmail(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/home");

  if (!email || !password) {
    return { ok: false, error: "Email and password are required." };
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { ok: false, error: "Wrong email or password." };
  }

  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/home");
}

/** Sends a password-reset email via Supabase Auth (requires Auth email templates enabled). */
export async function requestPasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!email) {
    return { ok: false, error: "Enter the email for your account." };
  }

  const supabase = await createServerSupabase();
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${site}/auth/callback?next=/profile`,
  });

  // Always show a generic success message to avoid email enumeration.
  if (error) {
    console.error("resetPasswordForEmail", error.message);
  }

  return {
    ok: true,
    message: "If that email has an account, you’ll get a reset link shortly. Check spam too.",
  };
}
