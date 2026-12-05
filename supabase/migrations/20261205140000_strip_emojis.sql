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
