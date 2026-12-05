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
