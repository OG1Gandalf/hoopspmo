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
