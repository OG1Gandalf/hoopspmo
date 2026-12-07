-- In-app password reset links (no email/SMS). Raw token is never stored.

create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists password_reset_tokens_user_id_idx
  on public.password_reset_tokens (user_id);

create index if not exists password_reset_tokens_email_created_idx
  on public.password_reset_tokens (lower(email), created_at desc);

alter table public.password_reset_tokens enable row level security;

-- No client policies: only service role / SECURITY DEFINER functions touch this table.

create or replace function public.create_password_reset_token(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_email text := lower(trim(p_email));
  v_user_id uuid;
  v_raw text;
  v_hash text;
  v_expires timestamptz := now() + interval '1 hour';
  v_recent int;
begin
  if v_email is null or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_email');
  end if;

  select id into v_user_id
    from auth.users
   where lower(email) = v_email
   limit 1;

  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select count(*)::int into v_recent
    from public.password_reset_tokens
   where lower(email) = v_email
     and created_at > now() - interval '1 hour'
     and used_at is null;

  if v_recent >= 5 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- Invalidate unused prior tokens for this user
  update public.password_reset_tokens
     set used_at = now()
   where user_id = v_user_id
     and used_at is null;

  v_raw := encode(gen_random_bytes(32), 'hex');
  v_hash := encode(digest(v_raw, 'sha256'), 'hex');

  insert into public.password_reset_tokens (user_id, email, token_hash, expires_at)
  values (v_user_id, v_email, v_hash, v_expires);

  return jsonb_build_object(
    'ok', true,
    'token', v_raw,
    'expires_at', v_expires
  );
end;
$$;

revoke all on function public.create_password_reset_token(text) from public;
grant execute on function public.create_password_reset_token(text) to service_role;

create or replace function public.consume_password_reset_token(p_token text, p_new_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_hash text;
  v_row public.password_reset_tokens%rowtype;
begin
  if p_token is null or char_length(trim(p_token)) < 20 then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;
  if p_new_password is null or char_length(p_new_password) < 8 then
    return jsonb_build_object('ok', false, 'error', 'weak_password');
  end if;

  v_hash := encode(digest(trim(p_token), 'sha256'), 'hex');

  select * into v_row
    from public.password_reset_tokens
   where token_hash = v_hash
   limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;
  if v_row.used_at is not null then
    return jsonb_build_object('ok', false, 'error', 'used');
  end if;
  if v_row.expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update auth.users
     set encrypted_password = crypt(p_new_password, gen_salt('bf')),
         updated_at = now()
   where id = v_row.user_id;

  update public.password_reset_tokens
     set used_at = now()
   where id = v_row.id;

  -- Invalidate any other unused tokens for this user
  update public.password_reset_tokens
     set used_at = coalesce(used_at, now())
   where user_id = v_row.user_id
     and used_at is null;

  return jsonb_build_object('ok', true, 'email', v_row.email);
end;
$$;

revoke all on function public.consume_password_reset_token(text, text) from public;
grant execute on function public.consume_password_reset_token(text, text) to service_role;
