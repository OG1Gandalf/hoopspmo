-- ===== supabase/migrations/20261205120000_core_schema.sql =====
-- Core schema for the agency project-management app.
-- Conventions: uuid PKs, created_at/updated_at (updated_at maintained by trigger),
-- workspace_id on every table except profiles (and the two global badge tables).

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Workspace, people
-- ---------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  timezone text not null default 'Asia/Kolkata',
  week_starts_on int not null default 1 check (week_starts_on between 0 and 6),
  -- standup_reminder_time, auto_rollover, story_points_enabled, sounds_enabled, ...
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- profiles.id is its own uuid. auth_user_id links to Supabase Auth once login
-- is switched on (the app currently runs without login).
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null,
  avatar_url text,
  email text,
  role_title text,
  emoji_status text,
  whatsapp_number text,
  timezone text not null default 'Asia/Kolkata',
  work_start time not null default '10:00',
  work_end time not null default '19:00',
  notification_prefs jsonb not null default '{}'::jsonb,
  xp int not null default 0,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  is_active boolean not null default true,
  primary key (workspace_id, user_id)
);

create table public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null,
  invited_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index workspace_invites_ws_email_key
  on public.workspace_invites (workspace_id, lower(email));

-- ---------------------------------------------------------------------------
-- Clients, projects, workflow
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  logo_url text,
  brand_color text not null default '#7C3AED',
  contact_name text,
  contact_phone text,
  contact_email text,
  instagram_handle text,
  notes text,
  is_archived boolean not null default false,
  deleted_at timestamptz,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  name text not null,
  key text not null check (key ~ '^[A-Z][A-Z0-9]{1,9}$'),
  description text,
  color text not null default '#7C3AED',
  emoji text not null default '',
  status text not null default 'active' check (status in ('active', 'on_hold', 'completed')),
  start_date date,
  end_date date,
  task_counter int not null default 0,
  deleted_at timestamptz,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index projects_ws_key_key
  on public.projects (workspace_id, key) where deleted_at is null;

create table public.workflow_statuses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade, -- null = workspace default
  name text not null,
  emoji text,
  color text not null default '#94A3B8',
  position int not null default 0,
  category text not null check (category in ('todo', 'in_progress', 'review', 'done')),
  wip_limit int check (wip_limit is null or wip_limit > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.labels (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  color text not null default '#7C3AED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create table public.cycles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  goal text,
  start_date date not null,
  end_date date not null,
  status text not null default 'planned' check (status in ('planned', 'active', 'completed')),
  completed_at timestamptz,
  deleted_at timestamptz,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
-- Only one active cycle per workspace.
create unique index cycles_one_active_per_workspace
  on public.cycles (workspace_id) where status = 'active' and deleted_at is null;

-- ---------------------------------------------------------------------------
-- Tasks and children
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  number int not null,                       -- per-project sequence, set by trigger
  title text not null,
  description jsonb,                         -- Tiptap document
  type text not null default 'other' check (type in (
    'reel', 'post', 'carousel', 'story', 'ad_campaign', 'shoot', 'edit',
    'design', 'copywriting', 'meeting', 'admin', 'other')),
  status_id uuid not null references public.workflow_statuses (id),
  priority text not null default 'medium' check (priority in ('urgent', 'high', 'medium', 'low')),
  assignee_id uuid references public.profiles (id) on delete set null,
  reporter_id uuid references public.profiles (id) on delete set null,
  cycle_id uuid references public.cycles (id) on delete set null, -- null = backlog
  backlog_rank text collate "C",             -- fractional index
  board_rank text collate "C",               -- fractional index
  due_date date,
  publish_date date,
  platform text check (platform in (
    'instagram', 'facebook', 'youtube', 'linkedin', 'google_ads', 'meta_ads', 'other')),
  estimate_minutes int check (estimate_minutes is null or estimate_minutes >= 0),
  story_points int check (story_points is null or story_points >= 0),
  parent_task_id uuid references public.tasks (id) on delete set null,
  completed_at timestamptz,
  deleted_at timestamptz,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, number)
);

create table public.task_watchers (
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, user_id)
);

create table public.task_labels (
  task_id uuid not null references public.tasks (id) on delete cascade,
  label_id uuid not null references public.labels (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, label_id)
);

create table public.task_dependencies (
  task_id uuid not null references public.tasks (id) on delete cascade,
  blocked_by_task_id uuid not null references public.tasks (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, blocked_by_task_id),
  check (task_id <> blocked_by_task_id)
);

create table public.subtasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  title text not null,
  is_done boolean not null default false,
  assignee_id uuid references public.profiles (id) on delete set null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  body jsonb not null,                       -- Tiptap document
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.comment_reactions (
  comment_id uuid not null references public.comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id, emoji)
);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  uploaded_by uuid references public.profiles (id) on delete set null,
  file_name text not null,
  storage_path text,                         -- null when this is a link
  mime_type text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  link_url text,                             -- Drive / YouTube / Instagram links
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (storage_path is not null or link_url is not null)
);

-- ---------------------------------------------------------------------------
-- Daily plans, standups, time
-- ---------------------------------------------------------------------------
create table public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  date date not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create table public.daily_plan_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  daily_plan_id uuid not null references public.daily_plans (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete cascade,
  custom_title text,
  start_time time,
  end_time time,
  position int not null default 0,
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (task_id is not null or custom_title is not null)
);

create table public.standups (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  date date not null,
  yesterday text,
  today text,
  blockers text,
  mood text check (mood is null or mood in ('great', 'good', 'ok', 'tired', 'sick')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create table public.standup_reactions (
  standup_id uuid not null references public.standups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (standup_id, user_id, emoji)
);

create table public.time_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  date date not null,
  minutes int not null check (minutes > 0),
  note text,
  started_at timestamptz,
  ended_at timestamptz,
  source text not null default 'manual' check (source in ('timer', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.active_timers (
  user_id uuid primary key references public.profiles (id) on delete cascade, -- one timer per person
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  started_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Activity log (append-only), notifications, gamification
-- ---------------------------------------------------------------------------
-- No foreign keys and no updated_at: this table is an immutable ledger, and
-- FK actions (set null / cascade) would otherwise try to modify rows.
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  actor_id uuid,
  entity_type text not null check (entity_type in (
    'task', 'project', 'client', 'cycle', 'comment', 'standup', 'time_log', 'member', 'settings')),
  entity_id uuid not null,
  action text not null,   -- created, updated, moved, assigned, commented, completed, deleted, restored, ...
  changes jsonb,          -- {field: {from, to}}
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Global reference data (not per workspace).
create table public.badges (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  emoji text not null,
  description text not null
);

create table public.user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_id uuid not null references public.badges (id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index tasks_project_status_idx on public.tasks (project_id, status_id) where deleted_at is null;
create index tasks_cycle_idx on public.tasks (cycle_id);
create index tasks_assignee_idx on public.tasks (assignee_id);
create index tasks_due_date_idx on public.tasks (due_date);
create index tasks_publish_date_idx on public.tasks (publish_date);
create index tasks_workspace_idx on public.tasks (workspace_id);
create index subtasks_task_idx on public.subtasks (task_id, position);
create index comments_task_idx on public.comments (task_id, created_at);
create index attachments_task_idx on public.attachments (task_id);
create index daily_plan_items_plan_idx on public.daily_plan_items (daily_plan_id, position);
create index standups_ws_date_idx on public.standups (workspace_id, date);
create index time_logs_user_date_idx on public.time_logs (user_id, date);
create index time_logs_task_idx on public.time_logs (task_id);
create index activity_log_ws_created_idx on public.activity_log (workspace_id, created_at desc);
create index activity_log_entity_idx on public.activity_log (entity_type, entity_id);
create index notifications_user_unread_idx on public.notifications (user_id, is_read, created_at desc);
create index workflow_statuses_ws_idx on public.workflow_statuses (workspace_id, project_id, position);


-- ===== supabase/migrations/20261205120100_triggers.sql =====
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


-- ===== supabase/migrations/20261205120200_rls.sql =====
-- Row Level Security: a user can read/write rows only if they are an active
-- member of the row's workspace. (See 20261205120300_open_mode.sql for the
-- temporary no-login policies that sit on top of this.)

-- Turn RLS on for every table in public.
do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Tables whose rows carry workspace_id and follow the plain membership rule.
do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'workspace_members', 'workspace_invites', 'clients', 'projects',
      'workflow_statuses', 'labels', 'cycles', 'tasks', 'task_watchers',
      'task_labels', 'task_dependencies', 'subtasks', 'comments',
      'comment_reactions', 'attachments', 'daily_plans', 'daily_plan_items',
      'standups', 'standup_reactions', 'time_logs', 'active_timers'
    ])
  loop
    execute format(
      'create policy members_all on public.%I for all
         using (public.is_workspace_member(workspace_id))
         with check (public.is_workspace_member(workspace_id))', t);
  end loop;
end;
$$;

-- Workspaces: members can read and update their workspace.
create policy members_select on public.workspaces for select
  using (public.is_workspace_member(id));
create policy members_update on public.workspaces for update
  using (public.is_workspace_member(id))
  with check (public.is_workspace_member(id));

-- Profiles: see yourself and people you share a workspace with; edit only yourself.
create policy profiles_select on public.profiles for select
  using (
    id = public.current_profile_id()
    or exists (
      select 1
      from public.workspace_members theirs
      where theirs.user_id = profiles.id
        and public.is_workspace_member(theirs.workspace_id)
    )
  );
create policy profiles_insert_self on public.profiles for insert
  with check (auth_user_id = auth.uid());
create policy profiles_update_self on public.profiles for update
  using (id = public.current_profile_id())
  with check (id = public.current_profile_id());

-- Activity log: members can read. No insert/update/delete policy exists, so only the
-- SECURITY DEFINER trigger can write, and nobody can change history.
create policy members_select on public.activity_log for select
  using (public.is_workspace_member(workspace_id));

-- Notifications: members can create them (e.g. @mentions, nudges);
-- only the recipient can read, update or delete.
create policy members_insert on public.notifications for insert
  with check (public.is_workspace_member(workspace_id));
create policy recipient_select on public.notifications for select
  using (user_id = public.current_profile_id());
create policy recipient_update on public.notifications for update
  using (user_id = public.current_profile_id())
  with check (user_id = public.current_profile_id());
create policy recipient_delete on public.notifications for delete
  using (user_id = public.current_profile_id());

-- Badges are global reference data; user_badges are written by server-side logic only.
create policy anyone_select on public.badges for select using (true);
create policy anyone_select on public.user_badges for select using (true);

-- ---------------------------------------------------------------------------
-- Storage: private "attachments" bucket, objects at <workspace_id>/<task_id>/<file>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 52428800) -- 50 MB
on conflict (id) do nothing;

create policy attachments_members_all on storage.objects for all
  using (
    bucket_id = 'attachments'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  )
  with check (
    bucket_id = 'attachments'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['tasks', 'comments', 'subtasks', 'standups', 'notifications', 'active_timers']
    loop
      execute format('alter publication supabase_realtime add table public.%I', t);
    end loop;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Badge definitions (Section 8)
-- ---------------------------------------------------------------------------
insert into public.badges (code, name, emoji, description) values
  ('first_blood',      'First Blood',       '', 'Completed your first task'),
  ('reel_machine',     'Reel Machine',      '', 'Shipped 10 reels'),
  ('early_bird',       'Early Bird',        '', 'Posted standup before 10 AM, 5 days in a row'),
  ('streak_7',         'Streak 7',          '', '7-day standup streak'),
  ('streak_30',        'Streak 30',         '', '30-day standup streak'),
  ('streak_100',       'Streak 100',        '', '100-day standup streak'),
  ('zero_overdue',     'Zero Overdue Week', '', 'A full week with nothing overdue'),
  ('approval_ace',     'Approval Ace',      '', '5 client approvals in one cycle'),
  ('night_owl',        'Night Owl',         '', 'Finished a task after midnight'),
  ('team_player',      'Team Player',       '', 'Wrote 20 comments');


-- ===== supabase/migrations/20261205120300_open_mode.sql =====
-- TEMPORARY "open mode": lets the app run with no login while we test the MVP.
--
-- Anyone with the project's anon key can read and write the app's data.
-- That is fine for local testing and a private preview, NOT for a public launch.
--
-- When login is switched on, add a new migration that drops every policy whose name
-- starts with 'open_mode_' (including the one on storage.objects). The membership
-- policies from 20261205120200_rls.sql then take over automatically.

do $$
declare
  t text;
begin
  -- Full access to ordinary app tables.
  for t in
    select tablename from pg_tables
    where schemaname = 'public'
      and tablename not in ('activity_log', 'badges', 'user_badges')
  loop
    execute format(
      'create policy open_mode_all on public.%I for all to anon, authenticated
         using (true) with check (true)', t);
  end loop;

  -- Read-only: the log is written by triggers only; badges are reference data.
  foreach t in array array['activity_log', 'badges', 'user_badges'] loop
    execute format(
      'create policy open_mode_select on public.%I for select to anon, authenticated
         using (true)', t);
  end loop;
end;
$$;

-- Storage: open access to the attachments bucket (used from phase 2).
create policy open_mode_attachments on storage.objects for all to anon, authenticated
  using (bucket_id = 'attachments')
  with check (bucket_id = 'attachments');


-- ===== supabase/migrations/20261205130000_phase2_activity_and_xp.sql =====
-- Phase 2: complete task history + XP.
--
-- 1. request_actor_id(): who is making this request when nobody is signed in.
--    The app sends an `x-actor-id` header (a profile id); PostgREST exposes request
--    headers to SQL through the `request.headers` setting. This is only as trustworthy
--    as open mode itself. Once login is on, current_profile_id() (from auth.uid())
--    takes precedence everywhere it is used.
-- 2. activity_log.task_id: every entry that belongs to a task (comments, subtasks,
--    attachments, labels, ...) carries the task id, so a task's Activity tab is one query.
-- 3. Triggers that log subtask / attachment / label / dependency changes.
-- 4. +10 XP the first time a task is completed.

-- ---------------------------------------------------------------------------
-- 1. Actor from request header
-- ---------------------------------------------------------------------------
create or replace function public.request_actor_id()
returns uuid
language plpgsql
stable
as $$
declare
  header text;
begin
  begin
    header := nullif(current_setting('request.headers', true), '')::json ->> 'x-actor-id';
  exception when others then
    return null;
  end;
  if header is null then
    return null;
  end if;
  begin
    return header::uuid;
  exception when others then
    return null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. activity_log.task_id
-- ---------------------------------------------------------------------------
alter table public.activity_log add column task_id uuid;
create index activity_log_task_idx on public.activity_log (task_id, created_at desc);

-- Same as the Phase 1 trigger, plus: header actor and task_id.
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
  related_task uuid;
  act text;
  diff jsonb := '{}'::jsonb;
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
    public.request_actor_id(),
    (row_j ->> 'updated_by')::uuid,
    (row_j ->> 'author_id')::uuid,
    (row_j ->> 'user_id')::uuid,
    (row_j ->> 'reporter_id')::uuid
  );

  related_task := case tg_argv[0]
    when 'task' then (row_j ->> 'id')::uuid
    when 'comment' then (row_j ->> 'task_id')::uuid
    when 'time_log' then (row_j ->> 'task_id')::uuid
    else null
  end;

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

  insert into public.activity_log (workspace_id, actor_id, entity_type, entity_id, task_id, action, changes)
  values (ws, actor, tg_argv[0], entity, related_task, act, diff);

  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Task child tables: subtasks, attachments, labels, dependencies
--    tg_argv[0] = kind
-- ---------------------------------------------------------------------------
create or replace function public.log_task_child_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_j jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  old_j jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  row_j jsonb := coalesce(new_j, old_j);
  act text;
  detail jsonb;
  label_name text;
begin
  case tg_argv[0]
    when 'subtask' then
      detail := jsonb_build_object('title', row_j ->> 'title');
      if tg_op = 'INSERT' then
        act := 'subtask_added';
      elsif tg_op = 'DELETE' then
        act := 'subtask_removed';
      elsif (new_j ->> 'is_done') is distinct from (old_j ->> 'is_done') then
        act := case when (new_j ->> 'is_done')::boolean then 'subtask_completed' else 'subtask_reopened' end;
      elsif (new_j ->> 'title') is distinct from (old_j ->> 'title') then
        act := 'subtask_renamed';
        detail := jsonb_build_object('from', old_j ->> 'title', 'to', new_j ->> 'title');
      else
        return null; -- reorder / assignee-only change
      end if;
    when 'attachment' then
      detail := jsonb_build_object('file_name', row_j ->> 'file_name', 'link_url', row_j ->> 'link_url');
      act := case when tg_op = 'INSERT' then 'attachment_added' else 'attachment_removed' end;
    when 'label' then
      select name into label_name from public.labels where id = (row_j ->> 'label_id')::uuid;
      detail := jsonb_build_object('label', coalesce(label_name, 'label'));
      act := case when tg_op = 'INSERT' then 'label_added' else 'label_removed' end;
    when 'dependency' then
      detail := jsonb_build_object('blocked_by_task_id', row_j ->> 'blocked_by_task_id');
      act := case when tg_op = 'INSERT' then 'dependency_added' else 'dependency_removed' end;
    else
      return null;
  end case;

  insert into public.activity_log (workspace_id, actor_id, entity_type, entity_id, task_id, action, changes)
  values (
    (row_j ->> 'workspace_id')::uuid,
    coalesce(public.current_profile_id(), public.request_actor_id(), (row_j ->> 'uploaded_by')::uuid),
    'task',
    (row_j ->> 'task_id')::uuid,
    (row_j ->> 'task_id')::uuid,
    act,
    detail
  );
  return null;
end;
$$;

create trigger log_activity after insert or update or delete on public.subtasks
  for each row execute function public.log_task_child_activity('subtask');
create trigger log_activity after insert or delete on public.attachments
  for each row execute function public.log_task_child_activity('attachment');
create trigger log_activity after insert or delete on public.task_labels
  for each row execute function public.log_task_child_activity('label');
create trigger log_activity after insert or delete on public.task_dependencies
  for each row execute function public.log_task_child_activity('dependency');

-- ---------------------------------------------------------------------------
-- 4. XP: +10 the first time a task is completed (to the assignee, else the actor).
--    Named so it fires before the activity trigger, which records the 'completed'
--    entry this check looks for.
-- ---------------------------------------------------------------------------
create or replace function public.award_task_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
begin
  if old.completed_at is null
     and new.completed_at is not null
     and not exists (
       select 1 from public.activity_log
       where entity_type = 'task' and entity_id = new.id and action = 'completed'
     )
  then
    recipient := coalesce(new.assignee_id, public.current_profile_id(), public.request_actor_id());
    if recipient is not null then
      update public.profiles set xp = xp + 10 where id = recipient;
    end if;
  end if;
  return null;
end;
$$;

create trigger award_task_xp after update of completed_at on public.tasks
  for each row execute function public.award_task_xp();


-- ===== supabase/migrations/20261205140000_strip_emojis.sql =====
-- Emoji is no longer used in the product. Columns stay (no rename),
-- but defaults and demo values become empty or plain text.

alter table public.projects alter column emoji set default '';

update public.projects set emoji = '';
update public.workflow_statuses set emoji = null;
update public.badges set emoji = '';

update public.profiles set emoji_status = 'Planning' where emoji_status like '%Planning%';
update public.profiles set emoji_status = 'In the zone' where emoji_status like '%In the zone%';
update public.profiles set emoji_status = 'On shoot' where emoji_status like '%On shoot%';

alter table public.standups drop constraint if exists standups_mood_check;
update public.standups set mood = case mood
  when U&'\+01F525' then 'great'
  when U&'\+01F60A' then 'good'
  when U&'\+01F610' then 'ok'
  when U&'\+01F629' then 'tired'
  when U&'\+01F912' then 'sick'
  else mood
end;
alter table public.standups add constraint standups_mood_check
  check (mood is null or mood in ('great', 'good', 'ok', 'tired', 'sick'));


-- ===== supabase/seed.sql =====
-- Minimal demo data for the MVP preview. Safe to run once on an empty database
-- (`supabase db reset` runs migrations and then this file).
-- Dates are relative to "today" so the demo always looks current.

-- Fixed ids keep the seed readable and let rows reference each other.
-- workspace  00000000-0000-4000-8000-000000000001
-- profiles   ...0000000000a1..a3     statuses ...0000000000b1..b9
-- clients    ...0000000000c1..c2     projects ...0000000000d1..d2
-- cycles     ...0000000000e1..e2     tasks    ...0000000000f1..f8

insert into public.workspaces (id, name) values
  ('00000000-0000-4000-8000-000000000001', 'VDS DigiTech');

insert into public.profiles (id, full_name, email, role_title, emoji_status, xp, current_streak, longest_streak) values
  ('00000000-0000-4000-8000-0000000000a1', 'Varun Mehta', 'varun@example.com', 'Project Manager', 'Planning',     120, 4, 9),
  ('00000000-0000-4000-8000-0000000000a2', 'Priya Nair',  'priya@example.com', 'Designer',        'In the zone',   90, 3, 6),
  ('00000000-0000-4000-8000-0000000000a3', 'Rahul Verma', 'rahul@example.com', 'Video Editor',    'On shoot',      60, 0, 2);

insert into public.workspace_members (workspace_id, user_id) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a2'),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a3');

-- Default content workflow (workspace-level)
insert into public.workflow_statuses (id, workspace_id, name, emoji, color, position, category) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000001', 'Ideas',             null, '#38BDF8', 1, 'todo'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000001', 'To Do',             null, '#38BDF8', 2, 'todo'),
  ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-000000000001', 'Scripting / Copy',  null, '#F59E0B', 3, 'in_progress'),
  ('00000000-0000-4000-8000-0000000000b4', '00000000-0000-4000-8000-000000000001', 'Shoot',             null, '#F59E0B', 4, 'in_progress'),
  ('00000000-0000-4000-8000-0000000000b5', '00000000-0000-4000-8000-000000000001', 'Editing / Design',  null, '#F59E0B', 5, 'in_progress'),
  ('00000000-0000-4000-8000-0000000000b6', '00000000-0000-4000-8000-000000000001', 'Internal Review',   null, '#EC4899', 6, 'review'),
  ('00000000-0000-4000-8000-0000000000b7', '00000000-0000-4000-8000-000000000001', 'Client Approval',   null, '#EC4899', 7, 'review'),
  ('00000000-0000-4000-8000-0000000000b8', '00000000-0000-4000-8000-000000000001', 'Scheduled',         null, '#22C55E', 8, 'done'),
  ('00000000-0000-4000-8000-0000000000b9', '00000000-0000-4000-8000-000000000001', 'Published / Done',  null, '#22C55E', 9, 'done');

insert into public.clients (id, workspace_id, name, brand_color, contact_name, instagram_handle) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000001', 'Vega Helmets',    '#F43F5E', 'Anil Vega',   '@vegahelmets'),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000001', 'Skyline Builders', '#0EA5E9', 'Meera Rao',   '@skylinebuilders');

insert into public.projects (id, workspace_id, client_id, name, key, color, emoji) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000c1', 'Vega Helmets – Reels & Posts', 'VEGA', '#F43F5E', ''),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000c2', 'Skyline – Launch Content',     'SKY',  '#0EA5E9', '');

-- One active cycle (this week) and one planned cycle (next week)
insert into public.cycles (id, workspace_id, name, goal, start_date, end_date, status) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-000000000001',
   'Week ' || to_char((date_trunc('week', current_date)::date), 'IW') || ' · '
     || to_char((date_trunc('week', current_date)::date), 'FMDD Mon') || '–'
     || to_char((date_trunc('week', current_date)::date) + 6, 'FMDD Mon'),
   'Ship the Vega reels and get Skyline walkthrough approved',
   (date_trunc('week', current_date)::date), ((date_trunc('week', current_date)::date) + 6), 'active'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-000000000001',
   'Week ' || to_char((date_trunc('week', current_date)::date) + 7, 'IW') || ' · '
     || to_char((date_trunc('week', current_date)::date) + 7, 'FMDD Mon') || '–'
     || to_char((date_trunc('week', current_date)::date) + 13, 'FMDD Mon'),
   null,
   ((date_trunc('week', current_date)::date) + 7), ((date_trunc('week', current_date)::date) + 13), 'planned');

-- Tasks (key numbers VEGA-1.. / SKY-1.. are assigned by a trigger)
insert into public.tasks
  (id, workspace_id, project_id, title, type, status_id, priority, assignee_id, reporter_id,
   cycle_id, due_date, publish_date, platform, estimate_minutes, backlog_rank, board_rank)
values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d1',
   'Shoot reel #3 – helmet unboxing', 'reel', '00000000-0000-4000-8000-0000000000b4', 'high',
   '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000a1',
   '00000000-0000-4000-8000-0000000000e1', current_date + 1, current_date + 4, 'instagram', 180, null, 'a0'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d1',
   'Edit reel #2 – rider POV', 'edit', '00000000-0000-4000-8000-0000000000b5', 'urgent',
   '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000a1',
   '00000000-0000-4000-8000-0000000000e1', current_date - 2, current_date + 2, 'instagram', 240, null, 'a0'),
  ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d1',
   'Design carousel – winter helmet sale', 'carousel', '00000000-0000-4000-8000-0000000000b6', 'medium',
   '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a1',
   '00000000-0000-4000-8000-0000000000e1', current_date + 2, current_date + 3, 'instagram', 150, null, 'a0'),
  ('00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d1',
   'Write captions for December posts', 'copywriting', '00000000-0000-4000-8000-0000000000b2', 'low',
   '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1',
   '00000000-0000-4000-8000-0000000000e1', current_date + 4, null, null, 60, null, 'a0'),
  ('00000000-0000-4000-8000-0000000000f5', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d1',
   'Reel idea: helmet myth-busting', 'reel', '00000000-0000-4000-8000-0000000000b1', 'medium',
   null, '00000000-0000-4000-8000-0000000000a2',
   null, null, null, 'instagram', null, 'a0', 'a0'),
  ('00000000-0000-4000-8000-0000000000f6', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d2',
   'Site walkthrough reel', 'reel', '00000000-0000-4000-8000-0000000000b7', 'high',
   '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000a1',
   '00000000-0000-4000-8000-0000000000e1', current_date + 1, current_date + 5, 'instagram', 300, null, 'a0'),
  ('00000000-0000-4000-8000-0000000000f7', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d2',
   'Brochure design', 'design', '00000000-0000-4000-8000-0000000000b2', 'medium',
   '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a1',
   null, current_date + 9, null, null, 240, 'a1', 'a1'),
  ('00000000-0000-4000-8000-0000000000f8', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d2',
   'Publish: Diwali offer post', 'post', '00000000-0000-4000-8000-0000000000b9', 'medium',
   '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a1',
   '00000000-0000-4000-8000-0000000000e1', current_date - 1, current_date - 1, 'instagram', 60, null, 'a0');

insert into public.subtasks (task_id, title, is_done, position) values
  ('00000000-0000-4000-8000-0000000000f1', 'Confirm location',   true,  0),
  ('00000000-0000-4000-8000-0000000000f1', 'Pack camera + gimbal', true,  1),
  ('00000000-0000-4000-8000-0000000000f1', 'Capture B-roll',     false, 2);

insert into public.comments (task_id, author_id, body) values
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000a1',
   '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"This one is overdue – can we lock the cut today?"}]}]}'::jsonb);

insert into public.time_logs (workspace_id, task_id, user_id, date, minutes, note, source) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a3', current_date,     90, 'Location recce', 'manual'),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000f8', '00000000-0000-4000-8000-0000000000a2', current_date - 1, 60, 'Final export',   'manual');

insert into public.standups (workspace_id, user_id, date, yesterday, today, blockers, mood) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a2', current_date,
   'Finished the Diwali post', 'Winter sale carousel', null, 'good'),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a3', current_date - 1,
   'Edited rider POV rough cut', 'Shoot prep', 'Waiting on music approval', 'ok');
