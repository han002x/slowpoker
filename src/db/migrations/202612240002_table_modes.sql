alter table public.rooms
  add column blind_mode text not null default 'fixed' check (blind_mode in ('fixed', 'hands', 'minutes')),
  add column blind_interval integer not null default 10 check (blind_interval between 1 and 10000),
  add column idle_mode boolean not null default false;

alter table public.game_actions
  add column chips integer check (chips >= 0);
