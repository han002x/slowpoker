alter table public.profiles
  add column public_id text,
  add constraint profiles_public_id_unique unique (public_id);

alter table public.profiles
  alter column public_id set default upper(left(gen_random_uuid()::text, 8));

do $$
declare
  player uuid;
begin
  for player in select id from public.profiles loop
    loop
      begin
        update public.profiles set public_id = default where id = player;
        exit;
      exception when unique_violation then
        -- Generate another ID if another profile already has this one.
        null;
      end;
    end loop;
  end loop;
end;
$$;

alter table public.profiles alter column public_id set not null;
