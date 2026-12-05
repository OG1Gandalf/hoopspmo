-- Google Auth: profile columns, handle_new_user, drop open-mode, avatars bucket,
-- invite acceptance helper, public_profiles view for teammate-safe reads.
--
-- profiles.id stays the app identity (existing FKs). New Google users get
-- id = auth.users.id and auth_user_id = auth.users.id. current_profile_id()
-- resolves either link.

-- ---------------------------------------------------------------------------
-- Profile columns for AUTH.md
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists google_avatar_url text,
  add column if not exists bio text,
  add column if not exists phone_whatsapp text,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists last_seen_at timestamptz,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists onboarding_step int not null default 0;

alter table public.profiles
  drop constraint if exists profiles_bio_len;
alter table public.profiles
  add constraint profiles_bio_len check (bio is null or char_length(bio) <= 160);

-- ---------------------------------------------------------------------------
-- current_profile_id: auth.uid() as profile id OR via auth_user_id
-- ---------------------------------------------------------------------------
create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles
   where deleted_at is null
     and (id = auth.uid() or auth_user_id = auth.uid())
   limit 1
$$;

-- ---------------------------------------------------------------------------
-- Create / link profile when a Google user first appears in auth.users
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  email_l text := lower(trim(coalesce(new.email, '')));
  full_name text := nullif(trim(coalesce(meta ->> 'full_name', meta ->> 'name', '')), '');
  avatar text := nullif(trim(coalesce(meta ->> 'avatar_url', meta ->> 'picture', '')), '');
  existing uuid;
begin
  if email_l = '' then
    return new;
  end if;

  -- Link an existing seed/invite profile that has this email and no auth link yet.
  select id into existing
    from public.profiles
   where lower(email) = email_l
     and auth_user_id is null
     and deleted_at is null
   limit 1;

  if existing is not null then
    update public.profiles set
      auth_user_id = new.id,
      email = email_l,
      google_avatar_url = coalesce(avatar, google_avatar_url),
      avatar_url = coalesce(avatar_url, avatar),
      full_name = coalesce(nullif(full_name, ''), profiles.full_name),
      updated_at = now()
    where id = existing;
    return new;
  end if;

  insert into public.profiles (
    id, auth_user_id, email, full_name, avatar_url, google_avatar_url
  ) values (
    new.id, new.id, email_l, coalesce(full_name, split_part(email_l, '@', 1)), avatar, avatar
  )
  on conflict (id) do update set
    auth_user_id = excluded.auth_user_id,
    email = excluded.email,
    google_avatar_url = coalesce(excluded.google_avatar_url, profiles.google_avatar_url),
    -- Never overwrite a custom name or avatar the user already set.
    full_name = coalesce(profiles.full_name, excluded.full_name),
    avatar_url = coalesce(profiles.avatar_url, excluded.avatar_url);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Refresh Google email / google avatar on every sign-in without clobbering custom fields.
create or replace function public.handle_user_sign_in()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  email_l text := lower(trim(coalesce(new.email, '')));
  avatar text := nullif(trim(coalesce(meta ->> 'avatar_url', meta ->> 'picture', '')), '');
begin
  update public.profiles set
    email = coalesce(nullif(email_l, ''), email),
    google_avatar_url = coalesce(avatar, google_avatar_url),
    last_seen_at = now(),
    updated_at = now()
  where id = new.id or auth_user_id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email, raw_user_meta_data, last_sign_in_at on auth.users
  for each row execute function public.handle_user_sign_in();

-- ---------------------------------------------------------------------------
-- Accept invite / open join / admin bootstrap (called from the callback with service role)
-- ---------------------------------------------------------------------------
create or replace function public.admit_user_to_workspace(
  p_auth_user uuid,
  p_mode text,
  p_is_admin boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  profile_id uuid;
  email_l text;
  ws uuid;
  invite_id uuid;
begin
  select id, lower(email) into profile_id, email_l
    from public.profiles
   where (id = p_auth_user or auth_user_id = p_auth_user)
     and deleted_at is null
   limit 1;

  if profile_id is null then
    return jsonb_build_object('ok', false, 'reason', 'no_profile');
  end if;

  -- Already a member?
  if exists (
    select 1 from public.workspace_members
     where user_id = profile_id and is_active
  ) then
    return jsonb_build_object('ok', true, 'reason', 'member', 'profile_id', profile_id);
  end if;

  select id into ws from public.workspaces order by created_at limit 1;

  -- Pending invite
  select id into invite_id
    from public.workspace_invites
   where ws is not null
     and workspace_id = ws
     and lower(email) = email_l
     and accepted_at is null
   limit 1;

  if invite_id is not null then
    update public.workspace_invites set accepted_at = now(), updated_at = now() where id = invite_id;
    insert into public.workspace_members (workspace_id, user_id, is_active)
    values (ws, profile_id, true)
    on conflict (workspace_id, user_id) do update set is_active = true;
    return jsonb_build_object('ok', true, 'reason', 'invite', 'profile_id', profile_id);
  end if;

  if p_mode = 'open' then
    if ws is null then
      insert into public.workspaces (name) values ('Hoops') returning id into ws;
    end if;
    insert into public.workspace_members (workspace_id, user_id, is_active)
    values (ws, profile_id, true)
    on conflict (workspace_id, user_id) do update set is_active = true;
    return jsonb_build_object('ok', true, 'reason', 'open', 'profile_id', profile_id);
  end if;

  -- Admin bootstrap: no workspace yet
  if ws is null and p_is_admin then
    insert into public.workspaces (name) values ('Hoops') returning id into ws;
    insert into public.workspace_members (workspace_id, user_id, is_active)
    values (ws, profile_id, true);
    return jsonb_build_object('ok', true, 'reason', 'admin_bootstrap', 'profile_id', profile_id);
  end if;

  return jsonb_build_object('ok', false, 'reason', 'not_invited', 'profile_id', profile_id);
end;
$$;

revoke all on function public.admit_user_to_workspace(uuid, text, boolean) from public;
grant execute on function public.admit_user_to_workspace(uuid, text, boolean) to service_role;

-- ---------------------------------------------------------------------------
-- Drop temporary open-mode policies (membership RLS underneath takes over)
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
      from pg_policies
     where policyname like 'open_mode_%'
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- public_profiles: fields teammates may see (no phone / notification_prefs)
-- ---------------------------------------------------------------------------
create or replace view public.public_profiles
with (security_invoker = true)
as
select
  id,
  full_name,
  avatar_url,
  role_title,
  emoji_status,
  bio,
  timezone,
  xp,
  current_streak,
  longest_streak,
  created_at,
  onboarding_completed_at,
  deleted_at
from public.profiles
where deleted_at is null;

grant select on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Avatars bucket: path <user_id>/avatar.*
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatars_owner_write on storage.objects;
drop policy if exists avatars_public_read on storage.objects;

create policy avatars_owner_write on storage.objects for all
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = coalesce(auth.uid()::text, '')
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = coalesce(auth.uid()::text, '')
  );

create policy avatars_public_read on storage.objects for select
  using (bucket_id = 'avatars');

-- ---------------------------------------------------------------------------
-- Invites: members can manage; signed-in users can read their own pending invite by email
-- (membership policies already cover workspace_invites for members)
-- ---------------------------------------------------------------------------
drop policy if exists invitee_select_own on public.workspace_invites;
create policy invitee_select_own on public.workspace_invites for select
  using (
    public.is_workspace_member(workspace_id)
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
