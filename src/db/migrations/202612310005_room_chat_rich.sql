alter table public.room_messages
  add column content jsonb;

update public.room_messages
  set content = jsonb_build_object('type', 'text', 'text', text)
  where content is null;

alter table public.room_messages
  alter column content set not null,
  drop column text;
