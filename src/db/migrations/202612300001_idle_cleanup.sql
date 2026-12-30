-- Existing records get a full retention window from the migration.
alter table public.profiles
  add column last_active_at timestamptz not null default now(),
  add column archived_hands bigint not null default 0,
  add column archived_wins bigint not null default 0,
  add column archived_net bigint not null default 0;
alter table public.rooms add column last_active_at timestamptz not null default now();

-- Only room-owned data cascades. Removing a player must never delete a room.
alter table public.room_members drop constraint room_members_room_id_fkey,
  add foreign key (room_id) references public.rooms(id) on delete cascade;
alter table public.games drop constraint games_room_id_fkey,
  add foreign key (room_id) references public.rooms(id) on delete cascade;
alter table public.hands drop constraint hands_game_id_fkey,
  add foreign key (game_id) references public.games(id) on delete cascade;
alter table public.game_states drop constraint game_states_game_id_fkey,
  add foreign key (game_id) references public.games(id) on delete cascade;
alter table public.game_actions drop constraint game_actions_game_id_hand_fkey,
  add foreign key (game_id, hand) references public.hands(game_id, number) on delete cascade;
alter table public.game_results drop constraint game_results_game_id_hand_fkey,
  add foreign key (game_id, hand) references public.hands(game_id, number) on delete cascade;

create index player_sessions_player_idx on public.player_sessions(player_id);
create index game_actions_player_idx on public.game_actions(player_id);
create index rooms_host_idx on public.rooms(host_id);
