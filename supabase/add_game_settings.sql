-- Add game settings columns to rooms table
-- Run this in your Supabase SQL Editor if you want to store game settings in the database

ALTER TABLE public.rooms
ADD COLUMN IF NOT EXISTS game_mode text default 'classic',
ADD COLUMN IF NOT EXISTS player_count integer default 4;

ALTER TABLE public.games
ADD COLUMN IF NOT EXISTS player3_id uuid references public.users(id) on delete cascade,
ADD COLUMN IF NOT EXISTS player4_id uuid references public.users(id) on delete cascade;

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

create index if not exists games_player3_idx on public.games(player3_id);
create index if not exists games_player4_idx on public.games(player4_id);

-- Example query to verify the columns were added:
-- SELECT id, game_mode, player_count FROM public.rooms LIMIT 1;
