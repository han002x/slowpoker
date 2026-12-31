alter table public.rooms add column chat_version integer not null default 0;

create table public.room_messages (
  room_id uuid not null,
  version integer not null,
  player_id uuid not null,
  text text not null check (char_length(text) between 1 and 240),
  sent_at timestamptz not null default now(),
  primary key (room_id, version),
  foreign key (room_id, player_id) references public.room_members(room_id, player_id) on delete cascade
);

alter table public.room_messages enable row level security;
revoke all on public.room_messages from public;
