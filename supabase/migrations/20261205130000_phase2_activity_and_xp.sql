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
