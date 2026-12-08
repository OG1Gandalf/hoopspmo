-- Transactional project create with columns + first Project Admin (Checkpoint 3)

create or replace function public.create_project_with_columns(
  p_workspace_id uuid,
  p_name text,
  p_key text,
  p_client_id uuid,
  p_color text,
  p_description text,
  p_start_date date,
  p_end_date date,
  p_emoji text,
  p_columns jsonb,
  p_save_template_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := public.current_profile_id();
  v_project uuid;
  v_col jsonb;
  v_i int := 0;
  v_name text := nullif(trim(p_name), '');
  v_key text := upper(trim(coalesce(p_key, '')));
  v_active int;
  v_todo int;
  v_done int;
begin
  if v_actor is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;
  -- Spec: only Workspace Owners create projects (opens the setup popup).
  if not public.is_workspace_owner(p_workspace_id) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 80 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;
  if v_key !~ '^[A-Z][A-Z0-9]{1,9}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_key');
  end if;
  if p_columns is null or jsonb_typeof(p_columns) <> 'array' or jsonb_array_length(p_columns) < 2 then
    return jsonb_build_object('ok', false, 'error', 'invalid_columns');
  end if;
  if jsonb_array_length(p_columns) > 15 then
    return jsonb_build_object('ok', false, 'error', 'too_many_columns');
  end if;

  -- Skip AFTER INSERT auto-seed; we insert columns ourselves.
  perform set_config('hoops.skip_board_seed', '1', true);

  begin
    insert into public.projects (
      workspace_id, client_id, name, key, description, color, emoji,
      start_date, end_date, updated_by
    ) values (
      p_workspace_id,
      p_client_id,
      v_name,
      v_key,
      nullif(trim(coalesce(p_description, '')), ''),
      coalesce(nullif(trim(p_color), ''), '#7C3AED'),
      coalesce(p_emoji, ''),
      p_start_date,
      p_end_date,
      v_actor
    )
    returning id into v_project;
  exception
    when unique_violation then
      return jsonb_build_object('ok', false, 'error', 'duplicate_key');
  end;

  for v_col in select * from jsonb_array_elements(p_columns)
  loop
    v_i := v_i + 1;
    insert into public.board_columns (
      workspace_id, project_id, name, emoji, color, category, position,
      wip_limit, shows_on_calendar, created_by
    ) values (
      p_workspace_id,
      v_project,
      left(trim(v_col ->> 'name'), 30),
      nullif(v_col ->> 'emoji', ''),
      coalesce(nullif(v_col ->> 'color', ''), '#94A3B8'),
      coalesce(v_col ->> 'category', 'todo'),
      coalesce(nullif(v_col ->> 'position', ''), lpad(v_i::text, 8, '0')),
      case
        when (v_col ->> 'wip_limit') is null or (v_col ->> 'wip_limit') = '' then null
        else least(99, greatest(1, (v_col ->> 'wip_limit')::int))
      end,
      coalesce((v_col ->> 'shows_on_calendar')::boolean, lower(v_col ->> 'name') like '%schedul%'),
      v_actor
    );
  end loop;

  select
    count(*) filter (where not is_archived),
    count(*) filter (where not is_archived and category = 'todo'),
    count(*) filter (where not is_archived and category = 'done')
    into v_active, v_todo, v_done
    from public.board_columns
   where project_id = v_project;

  if v_active < 2 or v_todo < 1 or v_done < 1 then
    raise exception 'BOARD_NEEDS_TODO_AND_DONE';
  end if;

  insert into public.project_admins (project_id, user_id, added_by)
  values (v_project, v_actor, v_actor)
  on conflict do nothing;

  if p_save_template_name is not null and length(trim(p_save_template_name)) > 0 then
    insert into public.column_templates (workspace_id, name, description, emoji, columns, is_builtin, is_default, created_by)
    values (
      p_workspace_id,
      left(trim(p_save_template_name), 60),
      'Saved from project setup',
      coalesce(p_emoji, '📋'),
      p_columns,
      false,
      false,
      v_actor
    )
    on conflict do nothing;
  end if;

  return jsonb_build_object('ok', true, 'project_id', v_project, 'key', v_key);
exception
  when others then
    return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

revoke all on function public.create_project_with_columns(
  uuid, text, text, uuid, text, text, date, date, text, jsonb, text
) from public;
grant execute on function public.create_project_with_columns(
  uuid, text, text, uuid, text, text, date, date, text, jsonb, text
) to authenticated;

-- Honour skip flag in auto-seed trigger
create or replace function public.seed_project_board_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tpl jsonb;
  v_col jsonb;
  v_i int := 0;
  v_actor uuid := coalesce(public.current_profile_id(), new.updated_by);
begin
  if nullif(current_setting('hoops.skip_board_seed', true), '') = '1' then
    return new;
  end if;

  if exists (select 1 from public.board_columns where project_id = new.id) then
    return new;
  end if;

  select t.columns into v_tpl
    from public.column_templates t
   where t.workspace_id = new.workspace_id
     and t.is_default
   limit 1;

  if v_tpl is null then
    select t.columns into v_tpl
      from public.column_templates t
     where t.workspace_id = new.workspace_id
       and t.is_builtin
       and lower(t.name) = 'content production'
     limit 1;
  end if;

  if v_tpl is null then
    v_tpl := '[
      {"name":"To Do","color":"#94A3B8","category":"todo","wip_limit":null,"shows_on_calendar":false},
      {"name":"Done","color":"#22C55E","category":"done","wip_limit":null,"shows_on_calendar":false}
    ]'::jsonb;
  end if;

  for v_col in select * from jsonb_array_elements(v_tpl)
  loop
    v_i := v_i + 1;
    insert into public.board_columns (
      workspace_id, project_id, name, emoji, color, category, position,
      wip_limit, shows_on_calendar, created_by
    ) values (
      new.workspace_id,
      new.id,
      left(trim(v_col ->> 'name'), 30),
      nullif(v_col ->> 'emoji', ''),
      coalesce(nullif(v_col ->> 'color', ''), '#94A3B8'),
      coalesce(v_col ->> 'category', 'todo'),
      lpad(v_i::text, 8, '0'),
      case
        when (v_col ->> 'wip_limit') is null or (v_col ->> 'wip_limit') = '' then null
        else least(99, greatest(1, (v_col ->> 'wip_limit')::int))
      end,
      coalesce((v_col ->> 'shows_on_calendar')::boolean, lower(v_col ->> 'name') like '%schedul%'),
      v_actor
    );
  end loop;

  if v_actor is not null then
    insert into public.project_admins (project_id, user_id, added_by)
    values (new.id, v_actor, v_actor)
    on conflict do nothing;
  end if;

  return new;
end;
$$;
