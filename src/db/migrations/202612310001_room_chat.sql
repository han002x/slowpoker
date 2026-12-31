alter table public.rooms add column chat_version integer not null default 0;

create table public.room_messages (
  room_id uuid not null,
  version integer not null,
  player_id uuid not null,
  content jsonb not null,
  sent_at timestamptz not null default statement_timestamp(),
  primary key (room_id, version),
  foreign key (room_id, player_id) references public.room_members(room_id, player_id) on delete cascade
);
