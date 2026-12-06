"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ONBOARDING_COOKIE, onboardingCookieOptions } from "@/lib/auth/onboarding-cookie";
import {
  parseNotificationPrefs,
  profileDetailsSchema,
  type NotificationPrefs,
  type ProfileDetailsInput,
} from "@/lib/profile/schema";
import { allowRate } from "@/lib/profile/rate-limit";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

async function requireAuthedProfile() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, auth_user_id, email, google_avatar_url, onboarding_step, onboarding_completed_at")
    .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
    .is("deleted_at", null)
    .maybeSingle();

  if (!profile) throw new Error("Profile not found");
  return { supabase, user, profile };
}

function timeToPg(hhmm: string): string {
  return hhmm.length === 5 ? `${hhmm}:00` : hhmm;
}

export async function saveProfileDetails(input: ProfileDetailsInput) {
  const parsed = profileDetailsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid profile" };
  }
  const { supabase, user, profile } = await requireAuthedProfile();
  if (!allowRate(`profile:${user.id}`)) {
    return { ok: false as const, error: "Too many updates — try again in a minute" };
  }

  const v = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: v.fullName,
      role_title: v.roleTitle,
      emoji_status: v.emojiStatus,
      bio: v.bio,
      phone_whatsapp: v.phoneWhatsapp,
      whatsapp_number: v.phoneWhatsapp,
      timezone: v.timezone,
      work_start: timeToPg(v.workStart),
      work_end: timeToPg(v.workEnd),
      updated_at: new Date().toISOString(),
    })
    .eq("id", profile.id);

  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/profile");
  revalidatePath("/home");
  return { ok: true as const };
}

export async function saveNotificationPrefs(prefs: NotificationPrefs) {
  const { supabase, user, profile } = await requireAuthedProfile();
  if (!allowRate(`profile:${user.id}`)) {
    return { ok: false as const, error: "Too many updates — try again in a minute" };
  }
  const cleaned = parseNotificationPrefs(prefs);
  const { error } = await supabase
    .from("profiles")
    .update({ notification_prefs: cleaned as Json, updated_at: new Date().toISOString() })
    .eq("id", profile.id);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/profile");
  return { ok: true as const };
}

export async function saveOnboardingStep(input: {
  step: 1 | 2 | 3;
  fullName?: string;
  roleTitle?: string | null;
  emojiStatus?: string | null;
  phoneWhatsapp?: string | null;
  finish?: boolean;
}) {
  const { supabase, user, profile } = await requireAuthedProfile();
  if (!allowRate(`onboarding:${user.id}`)) {
    return { ok: false as const, error: "Too many updates — try again in a minute" };
  }

  const patch: {
    onboarding_step: number;
    updated_at: string;
    full_name?: string;
    role_title?: string | null;
    emoji_status?: string | null;
    phone_whatsapp?: string | null;
    whatsapp_number?: string | null;
    onboarding_completed_at?: string;
    terms_accepted_at?: string;
  } = {
    onboarding_step: input.step,
    updated_at: new Date().toISOString(),
  };

  if (input.fullName !== undefined) {
    const name = profileDetailsSchema.safeParse({
      fullName: input.fullName,
      roleTitle: "",
      emojiStatus: null,
      bio: "",
      phoneWhatsapp: "",
      timezone: "Asia/Kolkata",
      workStart: "10:00",
      workEnd: "19:00",
    });
    if (!name.success) return { ok: false as const, error: name.error.issues[0]?.message ?? "Invalid name" };
    patch.full_name = name.data.fullName;
  }
  if (input.roleTitle !== undefined || input.emojiStatus !== undefined || input.phoneWhatsapp !== undefined) {
    const details = profileDetailsSchema.safeParse({
      fullName: "x",
      roleTitle: input.roleTitle ?? "",
      emojiStatus: input.emojiStatus ?? null,
      bio: "",
      phoneWhatsapp: input.phoneWhatsapp ?? "",
      timezone: "Asia/Kolkata",
      workStart: "10:00",
      workEnd: "19:00",
    });
    if (!details.success) {
      return { ok: false as const, error: details.error.issues[0]?.message ?? "Invalid details" };
    }
    patch.role_title = details.data.roleTitle;
    patch.emoji_status = details.data.emojiStatus;
    patch.phone_whatsapp = details.data.phoneWhatsapp;
    patch.whatsapp_number = details.data.phoneWhatsapp;
  }

  if (input.finish) {
    const now = new Date().toISOString();
    patch.onboarding_completed_at = now;
    patch.terms_accepted_at = now;
    patch.onboarding_step = 3;
  }

  const { error } = await supabase.from("profiles").update(patch).eq("id", profile.id);
  if (error) return { ok: false as const, error: error.message };

  if (input.finish) {
    const jar = await cookies();
    jar.set(ONBOARDING_COOKIE, "1", onboardingCookieOptions(true));
  }

  revalidatePath("/onboarding");
  revalidatePath("/home");
  return { ok: true as const };
}

export async function revertToGoogleAvatar() {
  const { supabase, user, profile } = await requireAuthedProfile();
  if (!allowRate(`avatar:${user.id}`)) {
    return { ok: false as const, error: "Too many updates — try again in a minute" };
  }
  const { data } = await supabase.from("profiles").select("google_avatar_url").eq("id", profile.id).maybeSingle();
  const url = data?.google_avatar_url ?? null;
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: url, updated_at: new Date().toISOString() })
    .eq("id", profile.id);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/profile");
  return { ok: true as const, avatarUrl: url };
}

export async function setAvatarUrl(publicUrl: string) {
  const { supabase, user, profile } = await requireAuthedProfile();
  if (!allowRate(`avatar:${user.id}`)) {
    return { ok: false as const, error: "Too many updates — try again in a minute" };
  }
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
    .eq("id", profile.id);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/profile");
  return { ok: true as const };
}

export async function downloadMyData() {
  const { supabase, user, profile } = await requireAuthedProfile();

  const [tasks, comments, timeLogs, standups, own, priv] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, number, title, status_id, created_at, completed_at")
      .eq("reporter_id", profile.id),
    supabase.from("comments").select("id, task_id, body, created_at").eq("author_id", profile.id),
    supabase.from("time_logs").select("id, task_id, date, minutes, note, created_at").eq("user_id", profile.id),
    supabase.from("standups").select("id, date, yesterday, today, blockers, mood, created_at").eq("user_id", profile.id),
    supabase
      .from("profiles")
      .select("id, full_name, role_title, emoji_status, bio, timezone, work_start, work_end, xp, current_streak, created_at")
      .eq("id", profile.id)
      .maybeSingle(),
    supabase.rpc("get_my_private_profile"),
  ]);

  const privateFields =
    priv.data && typeof priv.data === "object" && !Array.isArray(priv.data)
      ? (priv.data as Record<string, unknown>)
      : {};

  return {
    exportedAt: new Date().toISOString(),
    authUserId: user.id,
    profile: own.data
      ? {
          ...own.data,
          email: privateFields.email ?? user.email ?? null,
          phone_whatsapp: privateFields.phone_whatsapp ?? null,
          notification_prefs: parseNotificationPrefs(privateFields.notification_prefs),
        }
      : null,
    tasksCreated: tasks.data ?? [],
    comments: comments.data ?? [],
    timeLogs: timeLogs.data ?? [],
    standups: standups.data ?? [],
  };
}

export async function deleteMyAccount(confirm: string) {
  if (confirm !== "DELETE") {
    return { ok: false as const, error: 'Type DELETE in capitals to confirm' };
  }

  const { supabase, user, profile } = await requireAuthedProfile();

  const { error: softError } = await supabase.rpc("anonymise_profile", { p_profile: profile.id });
  if (softError) return { ok: false as const, error: softError.message };

  try {
    const service = createServiceSupabase();
    const { error: authError } = await service.auth.admin.deleteUser(user.id);
    if (authError) console.error("deleteUser", authError.message);
  } catch (error) {
    console.error("deleteUser", error);
  }

  await supabase.auth.signOut();
  return { ok: true as const };
}
