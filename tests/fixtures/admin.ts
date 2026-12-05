import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assertTestSupabase } from "../helpers/local-supabase-guard";
import { USERS, type TestUser } from "./users";

export type AdminEnv = {
  url: string;
  anonKey: string;
  serviceKey: string;
};

export function readTestEnv(env: NodeJS.ProcessEnv = process.env): AdminEnv {
  assertTestSupabase(env);
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) {
    throw new Error("Missing local Supabase URL / anon / service role for tests");
  }
  return { url, anonKey, serviceKey };
}

export function createServiceClient(env: AdminEnv = readTestEnv()): SupabaseClient {
  return createClient(env.url, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createAnonClient(env: AdminEnv = readTestEnv()): SupabaseClient {
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Ensure a Google-like auth user exists (email confirmed). */
export async function ensureAuthUser(user: TestUser, env: AdminEnv = readTestEnv()) {
  const service = createServiceClient(env);
  const listed = await service.auth.admin.listUsers({ page: 1, perPage: 200 });
  const existing = listed.data.users.find((u) => u.email?.toLowerCase() === user.email);
  if (existing) {
    await service.auth.admin.updateUserById(existing.id, {
      password: user.password,
      email_confirm: true,
      user_metadata: {
        full_name: user.fullName,
        name: user.fullName,
        email_verified: true,
      },
      app_metadata: { provider: "google", providers: ["google"] },
    });
    return existing.id;
  }
  const created = await service.auth.admin.createUser({
    email: user.email,
    password: user.password,
    email_confirm: true,
    user_metadata: {
      full_name: user.fullName,
      name: user.fullName,
      email_verified: true,
    },
    app_metadata: { provider: "google", providers: ["google"] },
  });
  if (created.error || !created.data.user) {
    throw new Error(created.error?.message ?? `Failed to create ${user.email}`);
  }
  return created.data.user.id;
}

export async function ensureWorkspaceMembers(env: AdminEnv = readTestEnv()) {
  const service = createServiceClient(env);
  const aliceId = await ensureAuthUser(USERS.A, env);
  await ensureAuthUser(USERS.B, env);
  await ensureAuthUser(USERS.C, env);
  await ensureAuthUser(USERS.O, env);

  // Profile rows come from handle_new_user trigger; wait briefly then link memberships.
  await new Promise((r) => setTimeout(r, 300));

  let { data: ws } = await service.from("workspaces").select("id").order("created_at").limit(1).maybeSingle();
  if (!ws) {
    const inserted = await service.from("workspaces").insert({ name: "Hoops Test" }).select("id").single();
    if (inserted.error) throw new Error(inserted.error.message);
    ws = inserted.data;
  }

  for (const u of [USERS.A, USERS.B, USERS.C]) {
    const { data: profile } = await service
      .from("profiles")
      .select("id")
      .eq("email", u.email)
      .maybeSingle();
    // Email may be column-revoked for authenticated; service role still sees it.
    // Fallback: match via auth_user_id after ensureAuthUser.
    let profileId = profile?.id;
    if (!profileId) {
      const authId = (await service.auth.admin.listUsers({ page: 1, perPage: 200 })).data.users.find(
        (x) => x.email?.toLowerCase() === u.email,
      )?.id;
      const again = await service
        .from("profiles")
        .select("id")
        .or(`id.eq.${authId},auth_user_id.eq.${authId}`)
        .maybeSingle();
      profileId = again.data?.id;
    }
    if (!profileId) throw new Error(`No profile for ${u.email}`);

    await service.from("profiles").update({
      full_name: u.fullName,
      role_title: u.roleTitle,
      onboarding_completed_at: new Date().toISOString(),
      terms_accepted_at: new Date().toISOString(),
      onboarding_step: 3,
    }).eq("id", profileId);

    await service.from("workspace_members").upsert(
      { workspace_id: ws.id, user_id: profileId, is_active: true },
      { onConflict: "workspace_id,user_id" },
    );
  }

  return { workspaceId: ws.id, aliceAuthId: aliceId };
}

export { USERS };
