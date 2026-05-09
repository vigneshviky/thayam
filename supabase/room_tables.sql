create extension if not exists "pgcrypto";

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  host_id text not null,
  status text not null default 'waiting',
  game_mode text not null default 'classic',
  player_count integer not null default 4,
  created_at timestamptz not null default now()
);

create table if not exists public.room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id text not null,
  seat integer not null check (seat between 0 and 3),
  created_at timestamptz not null default now(),
  unique (room_id, user_id),
  unique (room_id, seat)
);

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;

drop policy if exists "rooms public read" on public.rooms;
drop policy if exists "rooms public insert" on public.rooms;
drop policy if exists "rooms public update" on public.rooms;
drop policy if exists "room_players public read" on public.room_players;
drop policy if exists "room_players public insert" on public.room_players;
drop policy if exists "room_players public update" on public.room_players;

create policy "rooms public read"
on public.rooms for select
to anon, authenticated
using (true);

create policy "rooms public insert"
on public.rooms for insert
to anon, authenticated
with check (true);

create policy "rooms public update"
on public.rooms for update
to anon, authenticated
using (true)
with check (true);

create policy "room_players public read"
on public.room_players for select
to anon, authenticated
using (true);

create policy "room_players public insert"
on public.room_players for insert
to anon, authenticated
with check (true);

create policy "room_players public update"
on public.room_players for update
to anon, authenticated
using (true)
with check (true);

alter table public.rooms replica identity full;
alter table public.room_players replica identity full;

do $$
begin
  begin
    alter publication supabase_realtime add table public.rooms;
  exception when duplicate_object then
    null;
  end;

  begin
    alter publication supabase_realtime add table public.room_players;
  exception when duplicate_object then
    null;
  end;
end $$;
