-- Hosted Supabase supplies these schemas. This fixture runs only in a disposable test database.
do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end;
$$;
create schema slowpoker_test;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create schema realtime;
create table realtime.messages (extension text not null, topic text not null, payload jsonb not null);
alter table realtime.messages enable row level security;
grant usage on schema auth, realtime to authenticated;
grant select, insert on realtime.messages to authenticated;
create function realtime.topic() returns text language sql stable as $$
  select current_setting('realtime.topic', true)
$$;
create function realtime.send(payload jsonb, event text, topic text, private boolean)
returns void language plpgsql as $$
begin
  if not private then raise exception 'Expected private broadcast'; end if;
  insert into realtime.messages values ('broadcast', topic, payload);
  perform pg_notify('slowpoker_test', jsonb_build_object('topic', topic, 'event', event, 'payload', payload)::text);
end;
$$;
