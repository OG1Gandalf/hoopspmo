-- Email/password registration without Google OAuth.
-- Creates a confirmed auth user, profile, and workspace membership.

alter table public.profiles
  add column if not exists google_avatar_url text,
  add column if not exists bio text,
  add column if not exists phone_whatsapp text,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists last_seen_at timestamptz,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists onboarding_step int not null default 0;

create or replace function public.register_with_email(p_email text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_user_id uuid := gen_random_uuid();
  v_email text := lower(trim(p_email));
  v_name text;
  v_ws uuid;
begin
  if v_email is null or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_email');
  end if;
  if p_password is null or char_length(p_password) < 8 then
    return jsonb_build_object('ok', false, 'error', 'weak_password');
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    return jsonb_build_object('ok', false, 'error', 'email_taken');
  end if;

  v_name := split_part(v_email, '@', 1);

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('full_name', v_name),
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    gen_random_uuid(),
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', true
    ),
    'email',
    v_user_id::text,
    now(),
    now(),
    now()
  );

  insert into public.profiles (
    id,
    auth_user_id,
    email,
    full_name,
    onboarding_completed_at,
    onboarding_step,
    terms_accepted_at
  ) values (
    v_user_id,
    v_user_id,
    v_email,
    v_name,
    now(),
    3,
    now()
  )
  on conflict (id) do update set
    auth_user_id = excluded.auth_user_id,
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    onboarding_completed_at = coalesce(public.profiles.onboarding_completed_at, excluded.onboarding_completed_at),
    onboarding_step = greatest(public.profiles.onboarding_step, excluded.onboarding_step),
    updated_at = now();

  select id into v_ws from public.workspaces order by created_at limit 1;
  if v_ws is null then
    insert into public.workspaces (name) values ('Hoops') returning id into v_ws;
  end if;

  insert into public.workspace_members (workspace_id, user_id, is_active)
  values (v_ws, v_user_id, true)
  on conflict (workspace_id, user_id) do update set is_active = true;

  return jsonb_build_object('ok', true, 'user_id', v_user_id, 'email', v_email);
end;
$$;

revoke all on function public.register_with_email(text, text) from public;
grant execute on function public.register_with_email(text, text) to anon, authenticated;
