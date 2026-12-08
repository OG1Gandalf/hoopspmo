-- =============================================================================
-- Per-project board columns (Checkpoint 2)
-- Creates board_columns / project_admins / column_templates, migrates data from
-- workflow_statuses, remaps tasks.status_id, enforces RLS + invariants, enables
-- Realtime. Safe to re-run the data steps (idempotent guards).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helpers: ownership (can_edit_columns defined after project_admins exists)
-- ---------------------------------------------------------------------------
create or replace function public.is_workspace_owner(ws uuid)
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
       and m.role = 'owner'
  );
$$;

revoke all on function public.is_workspace_owner(uuid) from public;
grant execute on function public.is_workspace_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.board_columns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 30),
  emoji text,
  color text not null default '#94A3B8',
  category text not null check (category in ('todo', 'in_progress', 'review', 'done')),
  position text not null collate "C",
  wip_limit int check (wip_limit is null or wip_limit between 1 and 99),
  shows_on_calendar boolean not null default false,
  is_archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists board_columns_project_name_active_key
  on public.board_columns (project_id, lower(trim(name)))
  where not is_archived;

create index if not exists board_columns_project_position_idx
  on public.board_columns (project_id, position)
  where not is_archived;

create index if not exists board_columns_workspace_idx
  on public.board_columns (workspace_id);

drop trigger if exists board_columns_set_updated_at on public.board_columns;
create trigger board_columns_set_updated_at
  before update on public.board_columns
  for each row execute function public.set_updated_at();

create table if not exists public.project_admins (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists project_admins_user_idx on public.project_admins (user_id);

create table if not exists public.column_templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  description text,
  emoji text,
  columns jsonb not null default '[]'::jsonb,
  is_builtin boolean not null default false,
  is_default boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists column_templates_ws_name_key
  on public.column_templates (workspace_id, lower(trim(name)));

-- At most one default template per workspace
create unique index if not exists column_templates_one_default_per_ws
  on public.column_templates (workspace_id)
  where is_default;

drop trigger if exists column_templates_set_updated_at on public.column_templates;
create trigger column_templates_set_updated_at
  before update on public.column_templates
  for each row execute function public.set_updated_at();

-- Recreate can_edit_columns now that project_admins exists
create or replace function public.can_edit_columns(p_project uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ws uuid;
  v_only_owners boolean := false;
begin
  select workspace_id into v_ws from public.projects where id = p_project and deleted_at is null;
  if v_ws is null then
    return false;
  end if;

  if public.is_workspace_owner(v_ws) then
    return true;
  end if;

  select coalesce((settings ->> 'only_owners_edit_columns')::boolean, false)
    into v_only_owners
    from public.workspaces
   where id = v_ws;

  if v_only_owners then
    return false;
  end if;

  return exists (
    select 1
      from public.project_admins pa
     where pa.project_id = p_project
       and pa.user_id = public.current_profile_id()
  );
end;
$$;

revoke all on function public.can_edit_columns(uuid) from public;
grant execute on function public.can_edit_columns(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Activity log: allow board_column entity type
-- ---------------------------------------------------------------------------
alter table public.activity_log drop constraint if exists activity_log_entity_type_check;
alter table public.activity_log
  add constraint activity_log_entity_type_check
  check (entity_type in (
    'task', 'project', 'client', 'cycle', 'comment', 'standup', 'time_log',
    'member', 'settings', 'board_column'
  ));

-- ---------------------------------------------------------------------------
-- Data migration: copy workspace statuses → per-project board_columns
-- ---------------------------------------------------------------------------
-- Drop old FK before remap (new column ids are not in workflow_statuses)
alter table public.tasks drop constraint if exists tasks_status_id_fkey;

create or replace function public._migrate_project_board_columns_from_statuses(
  p_project_id uuid,
  p_workspace_id uuid,
  p_actor uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_src record;
  v_new_id uuid;
  v_map jsonb := '{}'::jsonb;
  v_status_rel regclass;
begin
  if exists (
    select 1 from public.board_columns c
     where c.project_id = p_project_id and not c.is_archived
  ) then
    return;
  end if;

  v_status_rel := coalesce(
    to_regclass('public.workflow_statuses'),
    to_regclass('public.workflow_statuses_retired')
  );

  if v_status_rel = 'public.workflow_statuses'::regclass then
    for v_src in
      select s.*
        from public.workflow_statuses s
       where s.workspace_id = p_workspace_id
         and (
           s.project_id = p_project_id
           or (
             s.project_id is null
             and not exists (
               select 1 from public.workflow_statuses s2
                where s2.workspace_id = p_workspace_id
                  and s2.project_id = p_project_id
             )
           )
         )
       order by s.position asc, s.created_at asc
    loop
      insert into public.board_columns (
        workspace_id, project_id, name, emoji, color, category, position,
        wip_limit, shows_on_calendar, is_archived, created_by
      ) values (
        p_workspace_id,
        p_project_id,
        left(trim(v_src.name), 30),
        v_src.emoji,
        coalesce(nullif(v_src.color, ''), '#94A3B8'),
        v_src.category,
        lpad(v_src.position::text, 8, '0'),
        case
          when v_src.wip_limit is null then null
          when v_src.wip_limit < 1 then 1
          when v_src.wip_limit > 99 then 99
          else v_src.wip_limit
        end,
        (lower(v_src.name) like '%schedul%'),
        false,
        p_actor
      ) returning id into v_new_id;
      v_map := v_map || jsonb_build_object(v_src.id::text, v_new_id::text);
    end loop;
  elsif v_status_rel = 'public.workflow_statuses_retired'::regclass then
    for v_src in
      select s.*
        from public.workflow_statuses_retired s
       where s.workspace_id = p_workspace_id
         and (
           s.project_id = p_project_id
           or (
             s.project_id is null
             and not exists (
               select 1 from public.workflow_statuses_retired s2
                where s2.workspace_id = p_workspace_id
                  and s2.project_id = p_project_id
             )
           )
         )
       order by s.position asc, s.created_at asc
    loop
      insert into public.board_columns (
        workspace_id, project_id, name, emoji, color, category, position,
        wip_limit, shows_on_calendar, is_archived, created_by
      ) values (
        p_workspace_id,
        p_project_id,
        left(trim(v_src.name), 30),
        v_src.emoji,
        coalesce(nullif(v_src.color, ''), '#94A3B8'),
        v_src.category,
        lpad(v_src.position::text, 8, '0'),
        case
          when v_src.wip_limit is null then null
          when v_src.wip_limit < 1 then 1
          when v_src.wip_limit > 99 then 99
          else v_src.wip_limit
        end,
        (lower(v_src.name) like '%schedul%'),
        false,
        p_actor
      ) returning id into v_new_id;
      v_map := v_map || jsonb_build_object(v_src.id::text, v_new_id::text);
    end loop;
  end if;

  if v_map = '{}'::jsonb then
    insert into public.board_columns (workspace_id, project_id, name, color, category, position, shows_on_calendar)
    values
      (p_workspace_id, p_project_id, 'To Do', '#94A3B8', 'todo', '00000001', false),
      (p_workspace_id, p_project_id, 'Done', '#22C55E', 'done', '00000002', false);
  else
    update public.tasks t
       set status_id = (v_map ->> t.status_id::text)::uuid
     where t.project_id = p_project_id
       and t.deleted_at is null
       and v_map ? t.status_id::text;
  end if;
end;
$$;

do $$
declare
  v_project record;
  v_owner uuid;
begin
  for v_project in
    select p.id, p.workspace_id, p.updated_by
      from public.projects p
     where p.deleted_at is null
  loop
    perform public._migrate_project_board_columns_from_statuses(
      v_project.id, v_project.workspace_id, v_project.updated_by
    );

    if not exists (select 1 from public.project_admins where project_id = v_project.id) then
      v_owner := v_project.updated_by;
      if v_owner is null then
        select m.user_id into v_owner
          from public.workspace_members m
         where m.workspace_id = v_project.workspace_id
           and m.is_active
           and m.role = 'owner'
         order by m.joined_at asc
         limit 1;
      end if;
      if v_owner is not null then
        insert into public.project_admins (project_id, user_id, added_by)
        values (v_project.id, v_owner, v_owner)
        on conflict do nothing;
      end if;
    end if;
  end loop;

  -- Name-based remap for any leftover task → retired/live statuses
  if to_regclass('public.workflow_statuses') is not null then
    update public.tasks t
       set status_id = c.id
      from public.workflow_statuses ws,
           public.board_columns c
     where t.status_id = ws.id
       and c.project_id = t.project_id
       and lower(trim(c.name)) = lower(trim(ws.name))
       and not c.is_archived
       and t.deleted_at is null
       and not exists (select 1 from public.board_columns bc where bc.id = t.status_id);
  elsif to_regclass('public.workflow_statuses_retired') is not null then
    update public.tasks t
       set status_id = c.id
      from public.workflow_statuses_retired ws,
           public.board_columns c
     where t.status_id = ws.id
       and c.project_id = t.project_id
       and lower(trim(c.name)) = lower(trim(ws.name))
       and not c.is_archived
       and t.deleted_at is null
       and not exists (select 1 from public.board_columns bc where bc.id = t.status_id);
  end if;
end;
$$;

drop function if exists public._migrate_project_board_columns_from_statuses(uuid, uuid, uuid);

-- Fail loud if any live task still points at a non-board_columns id
do $$
declare
  orphans int;
begin
  select count(*) into orphans
    from public.tasks t
   where t.deleted_at is null
     and not exists (select 1 from public.board_columns c where c.id = t.status_id);
  if orphans > 0 then
    raise exception 'board_columns migration left % tasks without a column', orphans;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Retarget tasks.status_id FK → board_columns
-- ---------------------------------------------------------------------------
alter table public.tasks
  add constraint tasks_status_id_fkey
  foreign key (status_id) references public.board_columns (id);

-- ---------------------------------------------------------------------------
-- Task triggers: category from board_columns + COLUMN_NOT_IN_PROJECT
-- ---------------------------------------------------------------------------
create or replace function public.tasks_before_insert()
returns trigger
language plpgsql
as $$
declare
  cat text;
  col_project uuid;
begin
  update public.projects
     set task_counter = task_counter + 1
   where id = new.project_id
  returning task_counter, workspace_id into new.number, new.workspace_id;

  if new.number is null then
    raise exception 'project % not found', new.project_id;
  end if;

  select category, project_id into cat, col_project
    from public.board_columns
   where id = new.status_id
     and not is_archived;

  if col_project is null then
    raise exception 'COLUMN_NOT_IN_PROJECT';
  end if;
  if col_project is distinct from new.project_id then
    raise exception 'COLUMN_NOT_IN_PROJECT';
  end if;

  if cat = 'done' and new.completed_at is null then
    new.completed_at := now();
  end if;
  return new;
end;
$$;

create or replace function public.tasks_before_update()
returns trigger
language plpgsql
as $$
declare
  cat text;
  col_project uuid;
begin
  new.number := old.number;
  new.workspace_id := old.workspace_id;

  if new.status_id is distinct from old.status_id then
    select category, project_id into cat, col_project
      from public.board_columns
     where id = new.status_id
       and not is_archived;

    if col_project is null or col_project is distinct from new.project_id then
      raise exception 'COLUMN_NOT_IN_PROJECT';
    end if;

    if cat = 'done' then
      new.completed_at := coalesce(new.completed_at, now());
    else
      new.completed_at := null;
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Board invariants + activity for column changes
-- ---------------------------------------------------------------------------
create or replace function public.enforce_board_column_invariants()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project uuid := coalesce(new.project_id, old.project_id);
  v_active int;
  v_todo int;
  v_done int;
begin
  -- Direct delete of a non-empty column
  if tg_op = 'DELETE' then
    if exists (
      select 1 from public.tasks t
       where t.status_id = old.id and t.deleted_at is null
    ) then
      raise exception 'COLUMN_NOT_EMPTY';
    end if;
  end if;

  -- Archiving a column that still has tasks (must use delete_column_and_move_tasks)
  if tg_op = 'UPDATE' and new.is_archived and not old.is_archived then
    if exists (
      select 1 from public.tasks t
       where t.status_id = new.id and t.deleted_at is null
    ) then
      raise exception 'COLUMN_NOT_EMPTY';
    end if;
  end if;

  select
    count(*) filter (where not is_archived),
    count(*) filter (where not is_archived and category = 'todo'),
    count(*) filter (where not is_archived and category = 'done')
    into v_active, v_todo, v_done
    from public.board_columns
   where project_id = v_project;

  if v_active > 15 then
    raise exception 'TOO_MANY_COLUMNS';
  end if;

  -- Enforce todo+done only when removing/archiving/changing category (not mid-seed INSERT).
  if tg_op in ('DELETE', 'UPDATE') then
    if v_active < 2 or v_todo < 1 or v_done < 1 then
      raise exception 'BOARD_NEEDS_TODO_AND_DONE';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_board_columns_invariants on public.board_columns;
create trigger trg_board_columns_invariants
  after insert or update or delete on public.board_columns
  for each row execute function public.enforce_board_column_invariants();

create or replace function public.log_board_column_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ws uuid;
  v_actor uuid;
  v_action text;
  v_changes jsonb := null;
  v_entity uuid;
  v_project uuid;
begin
  v_ws := coalesce(new.workspace_id, old.workspace_id);
  v_entity := coalesce(new.id, old.id);
  v_project := coalesce(new.project_id, old.project_id);
  v_actor := coalesce(public.current_profile_id(), new.created_by, old.created_by);

  if tg_op = 'INSERT' then
    v_action := 'created';
    v_changes := jsonb_build_object(
      'name', new.name,
      'project_id', v_project,
      'category', new.category
    );
  elsif tg_op = 'DELETE' then
    v_action := 'deleted';
    v_changes := jsonb_build_object('name', old.name, 'project_id', v_project);
  else
    if new.is_archived and not old.is_archived then
      v_action := 'archived';
      v_changes := jsonb_build_object('name', old.name, 'project_id', v_project);
    elsif new.name is distinct from old.name
       or new.emoji is distinct from old.emoji
       or new.color is distinct from old.color
       or new.category is distinct from old.category
       or new.position is distinct from old.position
       or new.wip_limit is distinct from old.wip_limit
       or new.shows_on_calendar is distinct from old.shows_on_calendar then
      v_action := 'updated';
      v_changes := jsonb_build_object(
        'project_id', v_project,
        'name', jsonb_build_object('from', old.name, 'to', new.name),
        'category', jsonb_build_object('from', old.category, 'to', new.category),
        'position', jsonb_build_object('from', old.position, 'to', new.position),
        'wip_limit', jsonb_build_object('from', old.wip_limit, 'to', new.wip_limit)
      );
    else
      return null;
    end if;
  end if;

  insert into public.activity_log (workspace_id, actor_id, entity_type, entity_id, action, changes)
  values (v_ws, v_actor, 'board_column', v_entity, v_action, v_changes);
  return null;
end;
$$;

drop trigger if exists trg_board_columns_activity on public.board_columns;
create trigger trg_board_columns_activity
  after insert or update or delete on public.board_columns
  for each row execute function public.log_board_column_activity();

-- ---------------------------------------------------------------------------
-- delete_column_and_move_tasks — one transaction via function
-- ---------------------------------------------------------------------------
create or replace function public.delete_column_and_move_tasks(
  p_column_id uuid,
  p_target_column_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_col public.board_columns%rowtype;
  v_target public.board_columns%rowtype;
  v_moved int := 0;
begin
  select * into v_col from public.board_columns where id = p_column_id and not is_archived;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'column_not_found');
  end if;

  if not public.can_edit_columns(v_col.project_id) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if p_target_column_id is null or p_target_column_id = p_column_id then
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  select * into v_target
    from public.board_columns
   where id = p_target_column_id
     and project_id = v_col.project_id
     and not is_archived;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  update public.tasks
     set status_id = v_target.id,
         updated_at = now()
   where status_id = v_col.id
     and deleted_at is null;
  get diagnostics v_moved = row_count;

  -- Archive without tripping COLUMN_NOT_EMPTY (tasks already moved)
  update public.board_columns
     set is_archived = true,
         updated_at = now()
   where id = v_col.id;

  insert into public.activity_log (workspace_id, actor_id, entity_type, entity_id, action, changes)
  values (
    v_col.workspace_id,
    public.current_profile_id(),
    'board_column',
    v_col.id,
    'deleted_and_moved',
    jsonb_build_object(
      'name', v_col.name,
      'moved_count', v_moved,
      'target_column_id', v_target.id,
      'target_name', v_target.name,
      'project_id', v_col.project_id
    )
  );

  return jsonb_build_object('ok', true, 'moved', v_moved, 'column_id', v_col.id);
end;
$$;

revoke all on function public.delete_column_and_move_tasks(uuid, uuid) from public;
grant execute on function public.delete_column_and_move_tasks(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Auto-seed columns for projects created without the setup popup (until CP3)
-- ---------------------------------------------------------------------------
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

drop trigger if exists trg_seed_project_board_columns on public.projects;
create trigger trg_seed_project_board_columns
  after insert on public.projects
  for each row execute function public.seed_project_board_columns();

-- ---------------------------------------------------------------------------
-- Built-in templates per workspace (idempotent)
-- ---------------------------------------------------------------------------
create or replace function public.seed_builtin_column_templates(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.column_templates (workspace_id, name, description, emoji, columns, is_builtin, is_default)
  values
    (
      p_workspace_id,
      'Content Production',
      'The default 9-column content workflow',
      '🎬',
      '[
        {"name":"Ideas","color":"#94A3B8","category":"todo","wip_limit":null,"shows_on_calendar":false},
        {"name":"To Do","color":"#64748B","category":"todo","wip_limit":null,"shows_on_calendar":false},
        {"name":"Scripting / Copy","color":"#3B82F6","category":"in_progress","wip_limit":null,"shows_on_calendar":false},
        {"name":"Shoot","color":"#8B5CF6","category":"in_progress","wip_limit":null,"shows_on_calendar":false},
        {"name":"Editing / Design","color":"#A855F7","category":"in_progress","wip_limit":null,"shows_on_calendar":false},
        {"name":"Internal Review","color":"#F59E0B","category":"review","wip_limit":null,"shows_on_calendar":false},
        {"name":"Client Approval","color":"#EC4899","category":"review","wip_limit":null,"shows_on_calendar":false},
        {"name":"Scheduled","color":"#14B8A6","category":"done","wip_limit":null,"shows_on_calendar":true},
        {"name":"Published / Done","color":"#22C55E","category":"done","wip_limit":null,"shows_on_calendar":false}
      ]'::jsonb,
      true,
      true
    ),
    (
      p_workspace_id,
      'Ad Campaign',
      'Brief through reporting',
      '📣',
      '[
        {"name":"Brief","color":"#94A3B8","category":"todo","shows_on_calendar":false},
        {"name":"Creative","color":"#3B82F6","category":"in_progress","shows_on_calendar":false},
        {"name":"Copy","color":"#8B5CF6","category":"in_progress","shows_on_calendar":false},
        {"name":"Internal Review","color":"#F59E0B","category":"review","shows_on_calendar":false},
        {"name":"Client Approval","color":"#EC4899","category":"review","shows_on_calendar":false},
        {"name":"Live","color":"#14B8A6","category":"in_progress","shows_on_calendar":true},
        {"name":"Reporting","color":"#0EA5E9","category":"review","shows_on_calendar":false},
        {"name":"Done","color":"#22C55E","category":"done","shows_on_calendar":false}
      ]'::jsonb,
      true,
      false
    ),
    (
      p_workspace_id,
      'Social Posting (simple)',
      'Ideas to posted',
      '🖼️',
      '[
        {"name":"Ideas","color":"#94A3B8","category":"todo","shows_on_calendar":false},
        {"name":"To Do","color":"#64748B","category":"todo","shows_on_calendar":false},
        {"name":"In Progress","color":"#3B82F6","category":"in_progress","shows_on_calendar":false},
        {"name":"Review","color":"#F59E0B","category":"review","shows_on_calendar":false},
        {"name":"Scheduled","color":"#14B8A6","category":"done","shows_on_calendar":true},
        {"name":"Posted","color":"#22C55E","category":"done","shows_on_calendar":false}
      ]'::jsonb,
      true,
      false
    ),
    (
      p_workspace_id,
      'Simple Kanban',
      'To Do → Doing → Done',
      '✅',
      '[
        {"name":"To Do","color":"#94A3B8","category":"todo","shows_on_calendar":false},
        {"name":"Doing","color":"#3B82F6","category":"in_progress","shows_on_calendar":false},
        {"name":"Done","color":"#22C55E","category":"done","shows_on_calendar":false}
      ]'::jsonb,
      true,
      false
    ),
    (
      p_workspace_id,
      'Blank',
      'Start with To Do and Done',
      '🧱',
      '[
        {"name":"To Do","color":"#94A3B8","category":"todo","shows_on_calendar":false},
        {"name":"Done","color":"#22C55E","category":"done","shows_on_calendar":false}
      ]'::jsonb,
      true,
      false
    )
  on conflict do nothing;
end;
$$;

revoke all on function public.seed_builtin_column_templates(uuid) from public;
grant execute on function public.seed_builtin_column_templates(uuid) to authenticated;

do $$
declare
  r record;
begin
  for r in select id from public.workspaces
  loop
    perform public.seed_builtin_column_templates(r.id);
  end loop;
end;
$$;

-- Hook create_workspace to seed templates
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
  perform public.seed_builtin_column_templates(v_ws);

  return jsonb_build_object('ok', true, 'workspace_id', v_ws, 'name', v_name);
end;
$$;

-- ---------------------------------------------------------------------------
-- Approval Ace badge: review category instead of hard-coded name
-- ---------------------------------------------------------------------------
create or replace function public.award_task_badges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
  local_hour int;
  approvals int;
begin
  if old.completed_at is not null or new.completed_at is null then
    return null;
  end if;

  recipient := coalesce(new.assignee_id, public.current_profile_id(), public.request_actor_id());
  if recipient is null then
    return null;
  end if;

  if exists (select 1 from public.tasks where assignee_id = recipient and completed_at is not null and deleted_at is null) then
    perform public.award_badge(recipient, 'first_blood');
  end if;

  if (select count(*) from public.tasks
      where assignee_id = recipient and type = 'reel' and completed_at is not null and deleted_at is null) >= 10 then
    perform public.award_badge(recipient, 'reel_machine');
  end if;

  local_hour := extract(hour from (new.completed_at at time zone public.workspace_tz(new.workspace_id)));
  if local_hour < 5 then
    perform public.award_badge(recipient, 'night_owl');
  end if;

  if new.cycle_id is not null then
    select count(distinct t.id) into approvals
      from public.tasks t
      join public.activity_log a on a.task_id = t.id and a.entity_type = 'task'
      join public.board_columns s on s.id::text = a.changes -> 'status_id' ->> 'from'
     where t.cycle_id = new.cycle_id
       and t.assignee_id = recipient
       and s.category = 'review';
    if approvals >= 5 then
      perform public.award_badge(recipient, 'approval_ace');
    end if;
  end if;

  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.board_columns enable row level security;
alter table public.project_admins enable row level security;
alter table public.column_templates enable row level security;

drop policy if exists members_select_board_columns on public.board_columns;
drop policy if exists editors_insert_board_columns on public.board_columns;
drop policy if exists editors_update_board_columns on public.board_columns;
drop policy if exists editors_delete_board_columns on public.board_columns;

create policy members_select_board_columns on public.board_columns for select
  using (public.is_workspace_member(workspace_id));

create policy editors_insert_board_columns on public.board_columns for insert
  with check (
    public.is_workspace_member(workspace_id)
    and public.can_edit_columns(project_id)
  );

create policy editors_update_board_columns on public.board_columns for update
  using (public.can_edit_columns(project_id))
  with check (public.can_edit_columns(project_id));

create policy editors_delete_board_columns on public.board_columns for delete
  using (public.can_edit_columns(project_id));

drop policy if exists members_select_project_admins on public.project_admins;
drop policy if exists owners_insert_project_admins on public.project_admins;
drop policy if exists owners_update_project_admins on public.project_admins;
drop policy if exists owners_delete_project_admins on public.project_admins;

create policy members_select_project_admins on public.project_admins for select
  using (
    exists (
      select 1 from public.projects p
       where p.id = project_id
         and public.is_workspace_member(p.workspace_id)
    )
  );

create policy owners_insert_project_admins on public.project_admins for insert
  with check (
    exists (
      select 1 from public.projects p
       where p.id = project_id
         and public.is_workspace_owner(p.workspace_id)
    )
  );

create policy owners_update_project_admins on public.project_admins for update
  using (
    exists (
      select 1 from public.projects p
       where p.id = project_id
         and public.is_workspace_owner(p.workspace_id)
    )
  )
  with check (
    exists (
      select 1 from public.projects p
       where p.id = project_id
         and public.is_workspace_owner(p.workspace_id)
    )
  );

create policy owners_delete_project_admins on public.project_admins for delete
  using (
    exists (
      select 1 from public.projects p
       where p.id = project_id
         and public.is_workspace_owner(p.workspace_id)
    )
  );

drop policy if exists members_select_column_templates on public.column_templates;
drop policy if exists editors_insert_column_templates on public.column_templates;
drop policy if exists owners_update_column_templates on public.column_templates;
drop policy if exists owners_delete_column_templates on public.column_templates;

create policy members_select_column_templates on public.column_templates for select
  using (public.is_workspace_member(workspace_id));

-- Owners and project admins (any project in the workspace) can create templates
create policy editors_insert_column_templates on public.column_templates for insert
  with check (
    public.is_workspace_owner(workspace_id)
    or (
      public.is_workspace_member(workspace_id)
      and exists (
        select 1
          from public.project_admins pa
          join public.projects p on p.id = pa.project_id
         where p.workspace_id = column_templates.workspace_id
           and pa.user_id = public.current_profile_id()
      )
      and not is_builtin
    )
  );

create policy owners_update_column_templates on public.column_templates for update
  using (public.is_workspace_owner(workspace_id))
  with check (public.is_workspace_owner(workspace_id));

create policy owners_delete_column_templates on public.column_templates for delete
  using (public.is_workspace_owner(workspace_id));

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      execute 'alter publication supabase_realtime add table public.board_columns';
    exception
      when duplicate_object then null;
    end;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Retire workflow_statuses (keep data for audit; app must use board_columns)
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.workflow_statuses') is not null
     and to_regclass('public.workflow_statuses_retired') is null then
    alter table public.workflow_statuses rename to workflow_statuses_retired;
  end if;
end;
$$;
