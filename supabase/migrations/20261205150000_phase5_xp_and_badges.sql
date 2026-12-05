-- Phase 5: the rest of the XP rules and automatic badges (Section 8).
--
-- XP: +5 per standup (first post of the day), +2 per time log, +25 to everyone who shipped
-- work in a cycle whose goal was met (the app calls award_cycle_goal when it completes one).
-- +10 per completed task already exists (award_task_xp, Phase 2).
--
-- Badges are written only here (user_badges is read-only to the app). Each award also drops
-- a notification row so the Phase 6 inbox can show it.
--
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.award_badge(p_user uuid, p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
  ws uuid;
  inserted int;
begin
  if p_user is null then
    return;
  end if;
  select id, name, description into b from public.badges where code = p_code;
  if b.id is null then
    return;
  end if;
  insert into public.user_badges (user_id, badge_id) values (p_user, b.id)
  on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted > 0 then
    select workspace_id into ws from public.workspace_members where user_id = p_user limit 1;
    if ws is not null then
      insert into public.notifications (workspace_id, user_id, type, title, body, link)
      values (ws, p_user, 'badge', 'New badge: ' || b.name, b.description, '/team/' || p_user);
    end if;
  end if;
end;
$$;

create or replace function public.workspace_tz(p_workspace uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select timezone from public.workspaces where id = p_workspace), 'Asia/Kolkata');
$$;

-- ---------------------------------------------------------------------------
-- Fix: "after update OF completed_at" never fired, because completed_at is set by a
-- BEFORE trigger when a task enters a done status, and Postgres only matches column
-- triggers against the columns named in the UPDATE statement. award_task_xp already
-- checks the old/new values itself, so it can run on every update.
-- ---------------------------------------------------------------------------
drop trigger if exists award_task_xp on public.tasks;
create trigger award_task_xp after update on public.tasks
  for each row execute function public.award_task_xp();

-- ---------------------------------------------------------------------------
-- Tasks: First Blood, Reel Machine, Night Owl, Approval Ace
-- Named zz_ so it runs after log_activity (triggers fire in name order), which
-- lets Approval Ace see the move that is happening right now.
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
      join public.workflow_statuses s on s.id::text = a.changes -> 'status_id' ->> 'from'
     where t.cycle_id = new.cycle_id
       and t.assignee_id = recipient
       and lower(s.name) = 'client approval';
    if approvals >= 5 then
      perform public.award_badge(recipient, 'approval_ace');
    end if;
  end if;

  return null;
end;
$$;

drop trigger if exists zz_award_task_badges on public.tasks;
create trigger zz_award_task_badges after update on public.tasks
  for each row execute function public.award_task_badges();

-- ---------------------------------------------------------------------------
-- Standups: +5 XP, Early Bird
-- ---------------------------------------------------------------------------
create or replace function public.award_standup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  tz text := public.workspace_tz(new.workspace_id);
  recent record;
begin
  update public.profiles set xp = xp + 5 where id = new.user_id;

  select count(*) as n,
         bool_and(extract(hour from (created_at at time zone tz)) < 10) as all_early,
         max(date) - min(date) as span
    into recent
    from (
      select created_at, date from public.standups
       where user_id = new.user_id
       order by date desc
       limit 5
    ) last5;
  if recent.n = 5 and recent.all_early and recent.span <= 6 then
    perform public.award_badge(new.user_id, 'early_bird');
  end if;
  return null;
end;
$$;

drop trigger if exists award_standup on public.standups;
create trigger award_standup after insert on public.standups
  for each row execute function public.award_standup();

-- ---------------------------------------------------------------------------
-- Streak badges (the app updates profiles.current_streak on the first standup of a day)
-- ---------------------------------------------------------------------------
create or replace function public.award_streak_badges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.current_streak >= 7 then perform public.award_badge(new.id, 'streak_7'); end if;
  if new.current_streak >= 30 then perform public.award_badge(new.id, 'streak_30'); end if;
  if new.current_streak >= 100 then perform public.award_badge(new.id, 'streak_100'); end if;
  return null;
end;
$$;

drop trigger if exists award_streak_badges on public.profiles;
create trigger award_streak_badges after update of current_streak on public.profiles
  for each row when (new.current_streak > old.current_streak)
  execute function public.award_streak_badges();

-- ---------------------------------------------------------------------------
-- Time logs: +2 XP
-- ---------------------------------------------------------------------------
create or replace function public.award_time_log_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set xp = xp + 2 where id = new.user_id;
  return null;
end;
$$;

drop trigger if exists award_time_log_xp on public.time_logs;
create trigger award_time_log_xp after insert on public.time_logs
  for each row execute function public.award_time_log_xp();

-- ---------------------------------------------------------------------------
-- Comments: Team Player (20 comments)
-- ---------------------------------------------------------------------------
create or replace function public.award_comment_badges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.comments where author_id = new.author_id and deleted_at is null) >= 20 then
    perform public.award_badge(new.author_id, 'team_player');
  end if;
  return null;
end;
$$;

drop trigger if exists award_comment_badges on public.comments;
create trigger award_comment_badges after insert on public.comments
  for each row execute function public.award_comment_badges();

-- ---------------------------------------------------------------------------
-- Cycle completed: Zero Overdue Week
-- Everyone who had work due during the cycle's dates and finished all of it on time.
-- ---------------------------------------------------------------------------
create or replace function public.award_cycle_badges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  member record;
begin
  if new.status <> 'completed' or old.status = 'completed' then
    return null;
  end if;
  for member in
    select t.assignee_id as user_id
      from public.tasks t
     where t.workspace_id = new.workspace_id
       and t.deleted_at is null
       and t.assignee_id is not null
       and t.due_date between new.start_date and new.end_date
     group by t.assignee_id
    having bool_and(t.completed_at is not null
                    and (t.completed_at at time zone public.workspace_tz(new.workspace_id))::date <= t.due_date)
  loop
    perform public.award_badge(member.user_id, 'zero_overdue');
  end loop;
  return null;
end;
$$;

drop trigger if exists award_cycle_badges on public.cycles;
create trigger award_cycle_badges after update of status on public.cycles
  for each row execute function public.award_cycle_badges();

-- ---------------------------------------------------------------------------
-- +25 XP when a cycle goal is met. Called once by the app from "Complete cycle".
-- Goes to everyone who completed a task in the cycle.
-- ---------------------------------------------------------------------------
create or replace function public.award_cycle_goal(p_cycle uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  awarded int;
begin
  with winners as (
    select distinct assignee_id as user_id from public.tasks
     where cycle_id = p_cycle and completed_at is not null and assignee_id is not null and deleted_at is null
  )
  update public.profiles p set xp = xp + 25 from winners w where p.id = w.user_id;
  get diagnostics awarded = row_count;
  return awarded;
end;
$$;
