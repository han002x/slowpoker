alter table public.rooms
  add column timebank jsonb check (timebank is null or hand_time_seconds is not null);
