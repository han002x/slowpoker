alter table public.rooms
  add column hand_time_seconds integer check (hand_time_seconds between 1 and 600);
