"use server";

import { redirect } from "next/navigation";
import { getAuthMode } from "@/lib/env";
import { createServerSupabase } from "@/lib/supabase/server";

export type AuthFormState = {
  ok: boolean;
  error?: string;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function mapRegisterError(code: string | undefined): string {
  switch (code) {
    case "invalid_email":
      return "Enter a valid email address.";
    case "weak_password":
      return "Password must be at least 8 characters.";
    case "email_taken":
      return "That email already has an account — sign in instead.";
    case "not_invited":
      return "You’re not on the invite list yet. Ask a teammate to invite this email.";
    default:
      return "Couldn’t create the account. Try again.";
  }
}

export async function registerWithEmail(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/profile");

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
    return { ok: false, error: signInError.message };
  }

  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/profile");
}

export async function signInWithEmail(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/profile");

  if (!email || !password) {
    return { ok: false, error: "Email and password are required." };
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { ok: false, error: "Wrong email or password." };
  }

  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/profile");
}
