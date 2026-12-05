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
