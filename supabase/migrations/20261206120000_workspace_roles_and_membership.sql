-- Workspace member roles, admin-gated invites/member updates,
-- membership-aware admit/register, and create_workspace.

-- ---------------------------------------------------------------------------
-- Role column
-- ---------------------------------------------------------------------------
alter table public.workspace_members
  add column if not exists role text not null default 'member';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'workspace_members_role_check'
  ) then
    alter table public.workspace_members
      add constraint workspace_members_role_check
      check (role in ('owner', 'admin', 'member'));
  end if;
end;
$$;

-- Earliest active member per workspace becomes owner (bootstrap).
update public.workspace_members wm
set role = 'owner'
from (
  select distinct on (workspace_id) workspace_id, user_id
  from public.workspace_members
  where is_active
  order by workspace_id, joined_at asc
) firsts
where wm.workspace_id = firsts.workspace_id
  and wm.user_id = firsts.user_id
  and wm.role = 'member';

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_workspace_admin(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws
      and m.user_id = public.current_profile_id()
      and m.is_active
      and m.role in ('owner', 'admin')
  );
$$;

revoke all on function public.is_workspace_admin(uuid) from public;
grant execute on function public.is_workspace_admin(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: tighten invites + members (drop blanket members_all)
-- ---------------------------------------------------------------------------
drop policy if exists members_all on public.workspace_members;
drop policy if exists members_all on public.workspace_invites;

create policy members_select on public.workspace_members for select
  using (public.is_workspace_member(workspace_id));

create policy admins_insert_members on public.workspace_members for insert
  with check (public.is_workspace_admin(workspace_id));

create policy admins_update_members on public.workspace_members for update
  using (public.is_workspace_admin(workspace_id))
  with check (public.is_workspace_admin(workspace_id));

create policy admins_delete_members on public.workspace_members for delete
  using (public.is_workspace_admin(workspace_id));

create policy members_select_invites on public.workspace_invites for select
  using (public.is_workspace_member(workspace_id));

create policy admins_insert_invites on public.workspace_invites for insert
  with check (public.is_workspace_admin(workspace_id));

create policy admins_update_invites on public.workspace_invites for update
  using (public.is_workspace_admin(workspace_id))
  with check (public.is_workspace_admin(workspace_id));

create policy admins_delete_invites on public.workspace_invites for delete
  using (public.is_workspace_admin(workspace_id));

-- Workspace updates: admins only (keep select for members).
drop policy if exists members_update on public.workspaces;
create policy admins_update on public.workspaces for update
  using (public.is_workspace_admin(id))
  with check (public.is_workspace_admin(id));

-- ---------------------------------------------------------------------------
-- create_workspace — signed-in user becomes owner
-- ---------------------------------------------------------------------------
create or replace function public.create_workspace(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile uuid := public.current_profile_id();
  v_name text := nullif(trim(p_name), '');
  v_ws uuid;
begin
  if v_profile is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;
  if v_name is null or char_length(v_name) < 2 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;
  if char_length(v_name) > 80 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;

  insert into public.workspaces (name) values (v_name) returning id into v_ws;
  insert into public.workspace_members (workspace_id, user_id, is_active, role)
  values (v_ws, v_profile, true, 'owner');

  return jsonb_build_object('ok', true, 'workspace_id', v_ws, 'name', v_name);
end;
$$;

revoke all on function public.create_workspace(text) from public;
grant execute on function public.create_workspace(text) to authenticated;

-- ---------------------------------------------------------------------------
-- admit_user_to_workspace — invite by email across any workspace; set roles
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

  if exists (
    select 1 from public.workspace_members
     where user_id = profile_id and is_active
  ) then
    return jsonb_build_object('ok', true, 'reason', 'member', 'profile_id', profile_id);
  end if;

  -- Pending invite for this email on any workspace
  select id, workspace_id into invite_id, ws
    from public.workspace_invites
   where lower(email) = email_l
     and accepted_at is null
   order by created_at asc
   limit 1;

  if invite_id is not null then
    update public.workspace_invites set accepted_at = now(), updated_at = now() where id = invite_id;
    insert into public.workspace_members (workspace_id, user_id, is_active, role)
    values (ws, profile_id, true, 'member')
    on conflict (workspace_id, user_id) do update set is_active = true;
    return jsonb_build_object('ok', true, 'reason', 'invite', 'profile_id', profile_id);
  end if;

  if p_mode = 'open' then
    select id into ws from public.workspaces order by created_at limit 1;
    if ws is null then
      insert into public.workspaces (name) values ('Hoops') returning id into ws;
      insert into public.workspace_members (workspace_id, user_id, is_active, role)
      values (ws, profile_id, true, 'owner');
    else
      insert into public.workspace_members (workspace_id, user_id, is_active, role)
      values (ws, profile_id, true, 'member')
      on conflict (workspace_id, user_id) do update set is_active = true;
    end if;
    return jsonb_build_object('ok', true, 'reason', 'open', 'profile_id', profile_id);
  end if;

  -- Admin bootstrap: no workspace yet
  select id into ws from public.workspaces order by created_at limit 1;
  if ws is null and p_is_admin then
    insert into public.workspaces (name) values ('Hoops') returning id into ws;
    insert into public.workspace_members (workspace_id, user_id, is_active, role)
    values (ws, profile_id, true, 'owner');
    return jsonb_build_object('ok', true, 'reason', 'admin_bootstrap', 'profile_id', profile_id);
  end if;

  return jsonb_build_object('ok', false, 'reason', 'not_invited', 'profile_id', profile_id);
end;
$$;

revoke all on function public.admit_user_to_workspace(uuid, text, boolean) from public;
grant execute on function public.admit_user_to_workspace(uuid, text, boolean) to service_role;

-- ---------------------------------------------------------------------------
-- register_with_email — respect invites + AUTH_MODE; set owner on bootstrap
-- ---------------------------------------------------------------------------
drop function if exists public.register_with_email(text, text);
drop function if exists public.register_with_email(text, text, text);

create or replace function public.register_with_email(
  p_email text,
  p_password text,
  p_mode text default 'open'
)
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
  v_invite_id uuid;
  v_mode text := coalesce(nullif(trim(p_mode), ''), 'open');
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
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id, 'authenticated', 'authenticated', v_email,
    crypt(p_password, gen_salt('bf')), now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('full_name', v_name),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_user_id,
    jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
    'email', v_user_id::text, now(), now(), now()
  );

  insert into public.profiles (
    id, auth_user_id, email, full_name,
    onboarding_completed_at, onboarding_step, terms_accepted_at
  ) values (
    v_user_id, v_user_id, v_email, v_name, now(), 3, now()
  )
  on conflict (id) do update set
    auth_user_id = excluded.auth_user_id,
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    onboarding_completed_at = coalesce(public.profiles.onboarding_completed_at, excluded.onboarding_completed_at),
    onboarding_step = greatest(public.profiles.onboarding_step, excluded.onboarding_step),
    updated_at = now();

  -- Prefer pending invite (any workspace)
  select id, workspace_id into v_invite_id, v_ws
    from public.workspace_invites
   where lower(email) = v_email
     and accepted_at is null
   order by created_at asc
   limit 1;

  if v_invite_id is not null then
    update public.workspace_invites set accepted_at = now(), updated_at = now() where id = v_invite_id;
    insert into public.workspace_members (workspace_id, user_id, is_active, role)
    values (v_ws, v_user_id, true, 'member')
    on conflict (workspace_id, user_id) do update set is_active = true;
    return jsonb_build_object('ok', true, 'user_id', v_user_id, 'email', v_email, 'reason', 'invite');
  end if;

  select id into v_ws from public.workspaces order by created_at limit 1;

  if v_ws is null then
    insert into public.workspaces (name) values ('Hoops') returning id into v_ws;
    insert into public.workspace_members (workspace_id, user_id, is_active, role)
    values (v_ws, v_user_id, true, 'owner');
    return jsonb_build_object('ok', true, 'user_id', v_user_id, 'email', v_email, 'reason', 'bootstrap');
  end if;

  if v_mode = 'open' then
    insert into public.workspace_members (workspace_id, user_id, is_active, role)
    values (v_ws, v_user_id, true, 'member')
    on conflict (workspace_id, user_id) do update set is_active = true;
    return jsonb_build_object('ok', true, 'user_id', v_user_id, 'email', v_email, 'reason', 'open');
  end if;

  -- invite_only without invite: roll back auth user is hard; mark not_invited
  -- Delete the orphan we just created so login cannot proceed with no membership.
  delete from auth.identities where user_id = v_user_id;
  delete from public.profiles where id = v_user_id;
  delete from auth.users where id = v_user_id;

  return jsonb_build_object('ok', false, 'error', 'not_invited');
end;
$$;

revoke all on function public.register_with_email(text, text, text) from public;
grant execute on function public.register_with_email(text, text, text) to anon, authenticated;
