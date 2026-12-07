"use server";

import { redirect } from "next/navigation";
import { mapRegisterErrorForTest } from "@/app/actions/auth-errors";
import { getAuthMode, getSiteUrl } from "@/lib/env";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";

export type AuthFormState = {
  ok: boolean;
  error?: string;
  message?: string;
  /** Shown in-app when email/SMS are not configured. */
  resetUrl?: string;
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

/**
 * Creates a one-time reset link and returns it to the UI (no email/SMS).
 * Temporary until Resend/SMS is wired.
 */
export async function requestPasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!email) {
    return { ok: false, error: "Enter the email for your account." };
  }

  let service;
  try {
    service = createServiceSupabase();
  } catch {
    return { ok: false, error: "Password reset isn’t configured on the server yet." };
  }

  const { data, error } = await service.rpc("create_password_reset_token", { p_email: email });
  if (error) {
    console.error("create_password_reset_token", error.message);
    return { ok: false, error: "Couldn’t create a reset link. Try again." };
  }

  const payload = data as { ok?: boolean; error?: string; token?: string; expires_at?: string } | null;
  if (!payload?.ok) {
    if (payload?.error === "not_found") {
      return { ok: false, error: "No account found for that email." };
    }
    if (payload?.error === "rate_limited") {
      return { ok: false, error: "Too many reset links. Wait an hour and try again." };
    }
    return { ok: false, error: "Couldn’t create a reset link. Check the email and try again." };
  }

  const resetUrl = `${getSiteUrl()}/reset-password?token=${payload.token}`;
  return {
    ok: true,
    message: "Copy this link and open it to set a new password. It expires in 1 hour and works once.",
    resetUrl,
  };
}

export async function completePasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const token = String(formData.get("token") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!token) {
    return { ok: false, error: "This reset link is missing or incomplete." };
  }
  if (password.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }
  if (password !== confirm) {
    return { ok: false, error: "Passwords don’t match." };
  }

  let service;
  try {
    service = createServiceSupabase();
  } catch {
    return { ok: false, error: "Password reset isn’t configured on the server yet." };
  }

  const { data, error } = await service.rpc("consume_password_reset_token", {
    p_token: token,
    p_new_password: password,
  });

  if (error) {
    console.error("consume_password_reset_token", error.message);
    return { ok: false, error: "Couldn’t update the password. Try a new reset link." };
  }

  const payload = data as { ok?: boolean; error?: string; email?: string } | null;
  if (!payload?.ok) {
    const map: Record<string, string> = {
      invalid_token: "This reset link is invalid.",
      used: "This reset link was already used. Request a new one.",
      expired: "This reset link expired. Request a new one.",
      weak_password: "Password must be at least 8 characters.",
    };
    return { ok: false, error: map[payload?.error ?? ""] ?? "Couldn’t update the password." };
  }

  const supabase = await createServerSupabase();
  const email = payload.email!;
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    return {
      ok: true,
      message: "Password updated. Sign in with your new password.",
    };
  }

  redirect("/home");
}
