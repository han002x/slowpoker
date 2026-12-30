alter table public.rooms
  drop constraint if exists rooms_capacity_check,
  add constraint rooms_capacity_check check (capacity between 2 and 9);

alter table public.room_members
  drop constraint if exists room_members_seat_check,
  add constraint room_members_seat_check check (seat between 0 and 8);

create table public.game_placements (
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.profiles(id),
  rank integer not null check (rank between 1 and 9),
  tied_count integer not null default 1 check (tied_count between 1 and 9),
  player_count integer not null check (player_count between 2 and 9),
  itm boolean not null,
  rating_delta double precision not null,
  primary key (game_id, player_id),
  check (rank + tied_count - 1 <= player_count)
);

create index game_placements_player_idx on public.game_placements(player_id, game_id);

alter table public.game_placements enable row level security;
revoke all on public.game_placements from public;

alter table public.profiles
  add column archived_tournament_games integer not null default 0 check (archived_tournament_games >= 0),
  add column archived_tournament_wins integer not null default 0 check (archived_tournament_wins >= 0),
  add column archived_tournament_itm integer not null default 0 check (archived_tournament_itm >= 0),
  add column archived_tournament_rank_sum double precision not null default 0 check (archived_tournament_rank_sum >= 0),
  add column archived_tournament_delta double precision not null default 0;
