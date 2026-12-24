create table public.profiles (
  id uuid primary key references auth.users(id),
  name text not null check (char_length(name) between 1 and 24),
  avatar text not null default 'jade' check (avatar in ('jade','indigo','gold','rose','sky','plum'))
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9A-F]{8}$'),
  name text not null check (char_length(name) between 1 and 40),
  host_id uuid not null references public.profiles(id),
  capacity integer not null check (capacity between 2 and 8),
  starting_chips integer not null check (starting_chips between 20 and 100000),
  small_blind integer not null check (small_blind > 0),
  big_blind integer not null check (big_blind > small_blind and big_blind <= starting_chips),
  current_game_id uuid
);

create table public.room_members (
  room_id uuid not null references public.rooms(id),
  player_id uuid not null references public.profiles(id),
  seat integer not null check (seat between 0 and 7),
  primary key (room_id, player_id),
  unique (room_id, seat)
);

create index room_members_player_idx on public.room_members(player_id, room_id);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id),
  status text not null default 'playing' check (status in ('playing', 'completed')),
  created_at timestamptz not null default now(),
  unique (room_id, id)
);
create unique index games_one_active_per_room on public.games(room_id) where status = 'playing';
alter table public.rooms add foreign key (id, current_game_id) references public.games(room_id, id);

create table public.hands (
  game_id uuid not null references public.games(id),
  number integer not null check (number > 0),
  completed boolean not null default false,
  primary key (game_id, number)
);

create table public.game_states (
  game_id uuid primary key references public.games(id),
  version integer not null check (version >= 0),
  snapshot jsonb not null
);

create table public.game_actions (
  game_id uuid not null,
  id uuid not null default gen_random_uuid(),
  hand integer not null,
  player_id uuid not null references public.profiles(id),
  version integer not null check (version >= 0),
  phase text not null check (phase in ('preflop','flop','turn','river')),
  action jsonb not null,
  automatic boolean not null,
  primary key (game_id, id),
  unique (game_id, version),
  foreign key (game_id, hand) references public.hands(game_id, number)
);
create index game_actions_hand_idx on public.game_actions(game_id, hand, version desc);

create table public.game_results (
  game_id uuid not null,
  hand integer not null,
  player_id uuid not null references public.profiles(id),
  won boolean not null,
  net integer not null,
  stack integer not null check (stack >= 0),
  primary key (game_id, hand, player_id),
  foreign key (game_id, hand) references public.hands(game_id, number)
);
create index game_results_player_idx on public.game_results(player_id, game_id, hand desc);

create table public.rate_limits (
  scope text not null,
  player_id uuid not null,
  "window" integer not null,
  count integer not null check (count > 0),
  primary key (scope, player_id)
);

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.games enable row level security;
alter table public.hands enable row level security;
alter table public.game_states enable row level security;
alter table public.game_actions enable row level security;
alter table public.game_results enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.profiles, public.rooms, public.room_members, public.games, public.hands,
  public.game_states, public.game_actions, public.game_results, public.rate_limits from public, anon, authenticated;

create function public.is_room_topic_member(topic text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.room_members
    where 'room:' || room_id::text = topic and player_id = (select auth.uid())
  );
$$;
revoke all on function public.is_room_topic_member(text) from public, anon;
grant execute on function public.is_room_topic_member(text) to authenticated;

create policy room_notifications on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and topic = (select realtime.topic())
    and (select public.is_room_topic_member(realtime.topic())));
create policy room_presence on realtime.messages for insert to authenticated
  with check (extension = 'presence' and topic = (select realtime.topic())
    and (select public.is_room_topic_member(realtime.topic())));

create function public.notify_room_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_table_name = 'rooms' then
    perform realtime.send('{}'::jsonb, 'change', 'room:' || new.id::text, true);
  else
    perform realtime.send('{}'::jsonb, 'change', 'room:' || new.room_id::text, true);
  end if;
  return new;
end;
$$;

create function public.notify_game_change()
returns trigger language plpgsql set search_path = ''
as $$
declare
  target_room uuid;
begin
  select room_id into strict target_room from public.games where id = new.game_id;
  perform realtime.send(jsonb_build_object('gameId', new.game_id, 'version', new.version),
    'change', 'room:' || target_room::text, true);
  return new;
end;
$$;

revoke all on function public.notify_room_change(), public.notify_game_change() from public, anon, authenticated;

create trigger notify_room_game after update of current_game_id on public.rooms
  for each row execute function public.notify_room_change();
create trigger notify_room_member after insert on public.room_members
  for each row execute function public.notify_room_change();
create trigger notify_game_state after insert or update on public.game_states
  for each row execute function public.notify_game_change();
