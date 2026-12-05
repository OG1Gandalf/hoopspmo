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
