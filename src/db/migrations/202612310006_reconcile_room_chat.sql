-- Dev databases that applied 202612310005 stored messages in content.
-- The chat_media migration has already ensured that media exists on both branches.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'room_messages' and column_name = 'content'
  ) then
    alter table public.room_messages add column text text;

    update public.room_messages
      set text = case content->>'type'
          when 'text' then content->>'text'
          when 'gif' then 'https://giphy.com/gifs/' || (content->>'id')
          when 'sticker' then (content->>'face') || ' ' || (content->>'caption')
        end,
        media = case when content->>'type' in ('gif', 'sticker') then content end;

    alter table public.room_messages
      alter column text set not null,
      drop column content;
  end if;
end $$;

alter table public.room_messages
  drop constraint if exists room_messages_text_check,
  add constraint room_messages_text_check check (char_length(text) between 1 and 400);
