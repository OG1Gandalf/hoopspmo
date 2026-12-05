-- Auth Checkpoint 4: hide sensitive profile columns from teammates at the DB layer.
-- Owners read them via get_my_private_profile(); updates still go through RLS + column grants.

-- ---------------------------------------------------------------------------
-- Private fields: email, phone, notification prefs — not selectable by authenticated
-- ---------------------------------------------------------------------------
revoke select (email, phone_whatsapp, whatsapp_number, notification_prefs)
  on public.profiles from anon, authenticated;

-- Owners (and service role) still need to update these via the app / admit path.
grant update (email, phone_whatsapp, whatsapp_number, notification_prefs)
  on public.profiles to authenticated;

create or replace function public.get_my_private_profile()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'email', email,
    'phone_whatsapp', phone_whatsapp,
    'whatsapp_number', whatsapp_number,
    'notification_prefs', notification_prefs
  )
  from public.profiles
  where id = public.current_profile_id()
    and deleted_at is null;
$$;

revoke all on function public.get_my_private_profile() from public;
grant execute on function public.get_my_private_profile() to authenticated;

-- Soft-delete anonymisation helper (also usable from service role / tests).
create or replace function public.anonymise_profile(p_profile uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_profile is distinct from public.current_profile_id()
     and auth.role() is distinct from 'service_role' then
    raise exception 'not allowed';
  end if;

  update public.profiles set
    full_name = 'Former member',
    email = null,
    avatar_url = null,
    google_avatar_url = null,
    role_title = null,
    emoji_status = null,
    bio = null,
    phone_whatsapp = null,
    whatsapp_number = null,
    notification_prefs = '{}'::jsonb,
    deleted_at = coalesce(deleted_at, now()),
    updated_at = now()
  where id = p_profile;

  update public.workspace_members
     set is_active = false
   where user_id = p_profile;
end;
$$;

revoke all on function public.anonymise_profile(uuid) from public;
grant execute on function public.anonymise_profile(uuid) to authenticated, service_role;
