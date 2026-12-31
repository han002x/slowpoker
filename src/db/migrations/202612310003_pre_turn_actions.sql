create table public.game_pre_turns (
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  hand integer not null check (hand > 0),
  phase text not null check (phase in ('preflop','flop','turn','river')),
  action jsonb not null,
  primary key (game_id, player_id)
);

alter table public.game_pre_turns enable row level security;
revoke all on public.game_pre_turns from public;
