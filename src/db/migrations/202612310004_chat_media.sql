-- Keep text for existing history and clients that only render plain messages.
alter table public.room_messages add column media jsonb;
