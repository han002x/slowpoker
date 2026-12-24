create table public.player_sessions (
  token_hash text primary key,
  player_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null
);

alter table public.player_sessions enable row level security;
revoke all on public.player_sessions from public;

alter table public.room_members add column last_seen_at timestamptz;
