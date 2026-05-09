create table if not exists public.users (
  id uuid primary key,
  username text unique not null
);

create table if not exists public.friends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  friend_id uuid not null references public.users(id) on delete cascade,
  unique (user_id, friend_id)
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('waiting', 'active', 'finished')),
  player1_id uuid not null references public.users(id) on delete cascade,
  player2_id uuid not null references public.users(id) on delete cascade,
  player3_id uuid references public.users(id) on delete cascade,
  player4_id uuid references public.users(id) on delete cascade,
  current_turn text not null,
  game_state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.moves (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.users(id) on delete cascade,
  move_data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists games_player1_idx on public.games(player1_id);
create index if not exists games_player2_idx on public.games(player2_id);
create index if not exists games_player3_idx on public.games(player3_id);
create index if not exists games_player4_idx on public.games(player4_id);
create index if not exists moves_game_idx on public.moves(game_id);

alter table public.users enable row level security;
alter table public.friends enable row level security;
alter table public.games enable row level security;
alter table public.moves enable row level security;

drop policy if exists "users_select_all" on public.users;
create policy "users_select_all" on public.users
for select
using (true);

drop policy if exists "users_upsert_self" on public.users;
create policy "users_upsert_self" on public.users
for all
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "friends_manage_self" on public.friends;
create policy "friends_manage_self" on public.friends
for all
using (auth.uid() = user_id or auth.uid() = friend_id)
with check (auth.uid() = user_id or auth.uid() = friend_id);

drop policy if exists "games_players_access" on public.games;
create policy "games_players_access" on public.games
for all
using (
  auth.uid() = player1_id
  or auth.uid() = player2_id
  or auth.uid() = player3_id
  or auth.uid() = player4_id
)
with check (
  auth.uid() = player1_id
  or auth.uid() = player2_id
  or auth.uid() = player3_id
  or auth.uid() = player4_id
);

drop policy if exists "moves_players_access" on public.moves;
create policy "moves_players_access" on public.moves
for all
using (
  exists (
    select 1
    from public.games
    where public.games.id = moves.game_id
      and (
        public.games.player1_id = auth.uid()
        or public.games.player2_id = auth.uid()
        or public.games.player3_id = auth.uid()
        or public.games.player4_id = auth.uid()
      )
  )
)
with check (
  exists (
    select 1
    from public.games
    where public.games.id = moves.game_id
      and (
        public.games.player1_id = auth.uid()
        or public.games.player2_id = auth.uid()
        or public.games.player3_id = auth.uid()
        or public.games.player4_id = auth.uid()
      )
  )
);
