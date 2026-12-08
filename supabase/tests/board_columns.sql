-- pgTAP suite for per-project board columns (run via `npm run test:db` when linked).
begin;
select plan(8);

select has_table('public', 'board_columns', 'board_columns exists');
select has_table('public', 'project_admins', 'project_admins exists');
select has_table('public', 'column_templates', 'column_templates exists');
select has_function('public', 'can_edit_columns', array['uuid'], 'can_edit_columns(uuid)');
select has_function('public', 'delete_column_and_move_tasks', array['uuid', 'uuid'], 'delete_column_and_move_tasks');
select has_function('public', 'is_workspace_owner', array['uuid'], 'is_workspace_owner(uuid)');

-- Live tasks must all point at board_columns
select is(
  (select count(*)::int
     from public.tasks t
    where t.deleted_at is null
      and not exists (select 1 from public.board_columns c where c.id = t.status_id)),
  0,
  'no orphan task status_id after migration'
);

-- Every project has at least one todo and one done column
select is(
  (select count(*)::int
     from public.projects p
    where p.deleted_at is null
      and (
        (select count(*) from public.board_columns c where c.project_id = p.id and not c.is_archived and c.category = 'todo') < 1
        or (select count(*) from public.board_columns c where c.project_id = p.id and not c.is_archived and c.category = 'done') < 1
      )),
  0,
  'every project has todo and done columns'
);

select * from finish();
rollback;
