-- Triggers: updated_at, task numbering, workspace inheritance, activity log.

-- ---------------------------------------------------------------------------
-- Identity helpers (work with or without Supabase Auth)
-- ---------------------------------------------------------------------------
-- The profile that belongs to the signed-in auth user (null when nobody is signed in).
create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles where auth_user_id = auth.uid()
$$;

create or replace function public.is_workspace_member(ws uuid)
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
  )
$$;

-- ---------------------------------------------------------------------------
-- updated_at on every table that has the column
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  for t in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables tb
      on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public'
      and c.column_name = 'updated_at'
      and tb.table_type = 'BASE TABLE'
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Child rows always inherit workspace_id from their parent, so a client can't
-- attach a row to another workspace's task by passing a different workspace_id.
-- Usage: trigger function args = (parent_table, fk_column)
-- ---------------------------------------------------------------------------
create or replace function public.inherit_workspace_id()
returns trigger
language plpgsql
as $$
declare
  ws uuid;
begin
  execute format('select workspace_id from public.%I where id = $1', tg_argv[0])
    into ws
    using (to_jsonb(new) ->> tg_argv[1])::uuid;
  if ws is null then
    raise exception 'parent % not found for %', tg_argv[0], tg_argv[1];
  end if;
  new.workspace_id := ws;
  return new;
end;
$$;

do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('task_watchers',      'tasks',       'task_id'),
      ('task_labels',        'tasks',       'task_id'),
      ('task_dependencies',  'tasks',       'task_id'),
      ('subtasks',           'tasks',       'task_id'),
      ('comments',           'tasks',       'task_id'),
      ('attachments',        'tasks',       'task_id'),
      ('active_timers',      'tasks',       'task_id'),
      ('comment_reactions',  'comments',    'comment_id'),
      ('standup_reactions',  'standups',    'standup_id'),
      ('daily_plan_items',   'daily_plans', 'daily_plan_id')
    ) as v(child, parent, fk)
  loop
    execute format(
      'create trigger inherit_workspace_id before insert on public.%I
         for each row execute function public.inherit_workspace_id(%L, %L)',
      r.child, r.parent, r.fk);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tasks: atomic per-project numbering (VEGA-12), workspace inheritance, completed_at
-- ---------------------------------------------------------------------------
create or replace function public.tasks_before_insert()
returns trigger
language plpgsql
as $$
declare
  cat text;
begin
  update public.projects
     set task_counter = task_counter + 1
   where id = new.project_id
  returning task_counter, workspace_id into new.number, new.workspace_id;

  if new.number is null then
    raise exception 'project % not found', new.project_id;
  end if;

  select category into cat from public.workflow_statuses where id = new.status_id;
  if cat = 'done' and new.completed_at is null then
    new.completed_at := now();
  end if;
  return new;
end;
$$;

create trigger tasks_before_insert before insert on public.tasks
  for each row execute function public.tasks_before_insert();

create or replace function public.tasks_before_update()
returns trigger
language plpgsql
as $$
declare
  cat text;
begin
  -- number and workspace never change
  new.number := old.number;
  new.workspace_id := old.workspace_id;

  if new.status_id is distinct from old.status_id then
    select category into cat from public.workflow_statuses where id = new.status_id;
    if cat = 'done' then
      new.completed_at := coalesce(new.completed_at, now());
    else
      new.completed_at := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger tasks_before_update before update on public.tasks
  for each row execute function public.tasks_before_update();

-- ---------------------------------------------------------------------------
-- Activity log (append-only). Written ONLY by this trigger (SECURITY DEFINER),
-- so client code can neither skip nor forge entries.
-- Trigger args: tg_argv[0] = entity_type
-- ---------------------------------------------------------------------------
create or replace function public.log_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_j jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  old_j jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  row_j jsonb := coalesce(new_j, old_j);
  ws uuid := (row_j ->> 'workspace_id')::uuid;
  entity uuid;
  actor uuid;
  act text;
  diff jsonb := '{}'::jsonb;
  -- keys that are noise in the log (ranks change on every drag, counters on every new task)
  ignored text[] := array['updated_at', 'updated_by', 'backlog_rank', 'board_rank', 'task_counter'];
  big text[] := array['description', 'body'];
  k text;
begin
  if tg_table_name = 'workspaces' then
    ws := (row_j ->> 'id')::uuid;
  end if;

  entity := coalesce((row_j ->> 'id')::uuid, (row_j ->> 'user_id')::uuid);

  actor := coalesce(
    public.current_profile_id(),
    (row_j ->> 'updated_by')::uuid,
    (row_j ->> 'author_id')::uuid,
    (row_j ->> 'user_id')::uuid,
    (row_j ->> 'reporter_id')::uuid
  );

  if tg_op = 'INSERT' then
    act := case tg_argv[0]
      when 'comment' then 'commented'
      when 'time_log' then 'logged_time'
      when 'member' then 'joined'
      else 'created'
    end;
    diff := null;
  elsif tg_op = 'DELETE' then
    act := 'deleted';
    diff := null;
  else
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('from', o.value, 'to', n.value)), '{}'::jsonb)
      into diff
      from jsonb_each(new_j) n
      left join jsonb_each(old_j) o on o.key = n.key
     where n.value is distinct from o.value
       and n.key <> all (ignored)
       and n.key <> all (big);

    foreach k in array big loop
      if (new_j -> k) is distinct from (old_j -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_object('changed', true));
      end if;
    end loop;

    if diff = '{}'::jsonb then
      return null; -- only ranks / timestamps changed: not worth a log line
    end if;

    act := 'updated';
    if (new_j ->> 'deleted_at') is not null and (old_j ->> 'deleted_at') is null then
      act := 'deleted';
    elsif (new_j ->> 'deleted_at') is null and (old_j ->> 'deleted_at') is not null then
      act := 'restored';
    elsif tg_argv[0] = 'task' and (new_j ->> 'completed_at') is not null and (old_j ->> 'completed_at') is null then
      act := 'completed';
    elsif tg_argv[0] = 'task' and diff ? 'status_id' then
      act := 'moved';
    elsif tg_argv[0] = 'task' and diff ? 'assignee_id' then
      act := 'assigned';
    elsif tg_argv[0] = 'cycle' and diff ? 'status' and new_j ->> 'status' = 'active' then
      act := 'started_cycle';
    elsif tg_argv[0] = 'cycle' and diff ? 'status' and new_j ->> 'status' = 'completed' then
      act := 'completed_cycle';
    end if;
  end if;

  insert into public.activity_log (workspace_id, actor_id, entity_type, entity_id, action, changes)
  values (ws, actor, tg_argv[0], entity, act, diff);

  return null;
end;
$$;

do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('tasks',             'task',     'insert or update or delete'),
      ('comments',          'comment',  'insert or update or delete'),
      ('cycles',            'cycle',    'insert or update or delete'),
      ('projects',          'project',  'insert or update or delete'),
      ('clients',           'client',   'insert or update or delete'),
      ('time_logs',         'time_log', 'insert or update or delete'),
      ('standups',          'standup',  'insert or update or delete'),
      ('workspace_members', 'member',   'insert'),
      ('workspaces',        'settings', 'update')
    ) as v(tbl, entity, ev)
  loop
    execute format(
      'create trigger log_activity after %s on public.%I
         for each row execute function public.log_activity(%L)',
      r.ev, r.tbl, r.entity);
  end loop;
end;
$$;

-- Block UPDATE/DELETE on the log for everyone (RLS also has no such policies).
create or replace function public.activity_log_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'activity_log is append-only';
end;
$$;

create trigger activity_log_no_update before update or delete on public.activity_log
  for each row execute function public.activity_log_immutable();
create trigger activity_log_no_truncate before truncate on public.activity_log
  for each statement execute function public.activity_log_immutable();
