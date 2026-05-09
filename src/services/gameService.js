import { createGameState } from '../game/engine';
import { GAME_STATUS } from '../game/constants';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { ensureUserProfile } from './friendService';

const STORAGE_KEYS = {
  games: 'thayam-games',
  moves: 'thayam-moves',
};

const realtimeTarget = typeof window !== 'undefined' ? window : new EventTarget();

function readCollection(key) {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    return JSON.parse(window.localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

function writeCollection(key, value) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
  realtimeTarget.dispatchEvent(new CustomEvent(`storage:${key}`, { detail: value }));
}

function normalizeGameRecord(record) {
  if (!record) {
    return null;
  }

  return {
    ...record,
    status: record.status || GAME_STATUS.WAITING,
    game_state: record.game_state || createGameState(),
  };
}

function buildGamePayload({ gameId, player1, player2 }) {
  return {
    id: gameId || crypto.randomUUID(),
    status: GAME_STATUS.WAITING,
    player1_id: player1.id,
    player2_id: player2.id,
    current_turn: 'player1',
    game_state: createGameState({
      player1: { id: player1.id, username: player1.username },
      player2: { id: player2.id, username: player2.username },
    }),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function buildRoomGamePayload({ roomId, players, mode = 'classic', playerCount = players.length, playerSetup = [] }) {
  const seatLimit = Math.min(4, Math.max(2, Number(playerCount) || players.length));
  const playersBySeat = new Map(players.map((roomPlayer) => [roomPlayer.seat, roomPlayer]));
  const orderedEntries = Array.from({ length: seatLimit }, (_, seat) => {
    const roomPlayer = playersBySeat.get(seat);
    const isBot = (playerSetup[seat] || 'human') === 'bot';

    if (roomPlayer) {
      return [
        `player${seat + 1}`,
        {
          id: roomPlayer.user_id,
          username: roomPlayer.display_name || `Player ${seat + 1}`,
        },
      ];
    }

    if (isBot) {
      return [
        `player${seat + 1}`,
        {
          id: `bot:${roomId}:${seat + 1}`,
          username: `Bot ${seat + 1}`,
        },
      ];
    }

    return null;
  }).filter(Boolean);

  const gameState = createGameState(Object.fromEntries(orderedEntries), {
    mode,
    playerCount: seatLimit,
  });

  gameState.playerTypes = Object.fromEntries(
    orderedEntries.map(([playerKey, player]) => [playerKey, String(player.id).startsWith('bot:') ? 'bot' : 'human']),
  );

  return {
    id: roomId,
    status: GAME_STATUS.ACTIVE,
    player1_id: gameState.players.player1?.userId || null,
    player2_id: gameState.players.player2?.userId || null,
    player3_id: gameState.players.player3?.userId || null,
    player4_id: gameState.players.player4?.userId || null,
    current_turn: gameState.currentTurn,
    game_state: {
      ...gameState,
      status: GAME_STATUS.ACTIVE,
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function createGameInvite({ player1, player2 }) {
  const payload = buildGamePayload({ player1, player2 });

  if (!isSupabaseConfigured) {
    const games = readCollection(STORAGE_KEYS.games);
    games.unshift(payload);
    writeCollection(STORAGE_KEYS.games, games);
    return payload;
  }

  const { data, error } = await supabase.from('games').insert(payload).select().single();

  if (error) {
    throw error;
  }

  return data;
}

export async function createRoomGame({ roomId, players, mode = 'classic', playerCount = players.length, playerSetup = [] }) {
  const payload = buildRoomGamePayload({ roomId, players, mode, playerCount, playerSetup });

  if (!isSupabaseConfigured) {
    const games = readCollection(STORAGE_KEYS.games).filter((game) => game.id !== roomId);
    games.unshift(payload);
    writeCollection(STORAGE_KEYS.games, games);
    return payload;
  }

  await Promise.all(
    players
      .map((player, index) =>
      ensureUserProfile({
        id: player.user_id,
        username: `${player.display_name || `Player ${index + 1}`}__${player.user_id.slice(0, 8)}`,
        normalize: false,
      }),
    ),
  );

  await Promise.all(
    Object.entries(payload.game_state?.players || {})
      .filter(([, player]) => String(player.userId || '').startsWith('bot:'))
      .map(([playerKey, player], index) =>
        ensureUserProfile({
          id: player.userId,
          username: `${player.label || playerKey || `Bot ${index + 1}`}__${String(player.userId).slice(-8)}`,
          normalize: false,
        }),
      ),
  );

  let data = null;
  let error = null;

  ({ data, error } = await supabase
    .from('games')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .maybeSingle());

  if (error && `${error.message || ''}`.toLowerCase().includes('player3_id')) {
    if (players.length > 2) {
      throw new Error('Supabase multiplayer schema needs player3/player4 support. Run the SQL in supabase/add_game_settings.sql and try again.');
    }

    const fallbackPayload = {
      ...payload,
    };
    delete fallbackPayload.player3_id;
    delete fallbackPayload.player4_id;

    ({ data, error } = await supabase
      .from('games')
      .upsert(fallbackPayload, { onConflict: 'id' })
      .select()
      .maybeSingle());
  }

  if (error) {
    throw error;
  }

  return normalizeGameRecord(data || payload);
}

export async function updateGameState(gameId, nextState, playerId) {
  const moveRecord = {
    id: crypto.randomUUID(),
    game_id: gameId,
    player_id: playerId,
    move_data: nextState.lastMove || { type: 'sync' },
    created_at: new Date().toISOString(),
  };

  if (!isSupabaseConfigured) {
    const games = readCollection(STORAGE_KEYS.games);
    const nextGames = games.map((game) =>
      game.id === gameId
        ? {
            ...game,
            status: nextState.status,
            current_turn: nextState.currentTurn,
            game_state: nextState,
            updated_at: new Date().toISOString(),
          }
        : game,
    );
    writeCollection(STORAGE_KEYS.games, nextGames);
    writeCollection(STORAGE_KEYS.moves, [moveRecord, ...readCollection(STORAGE_KEYS.moves)]);
    return nextGames.find((game) => game.id === gameId);
  }

  const { data, error } = await supabase
    .from('games')
    .update({
      status: nextState.status,
      current_turn: nextState.currentTurn,
      game_state: nextState,
      updated_at: new Date().toISOString(),
    })
    .eq('id', gameId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  const { error: moveError } = await supabase.from('moves').insert(moveRecord);

  if (moveError) {
    throw moveError;
  }

  return data;
}

export async function listGamesForUser(userId) {
  if (!userId) {
    return [];
  }

  if (!isSupabaseConfigured) {
    return readCollection(STORAGE_KEYS.games).filter(
      (game) => game.player1_id === userId || game.player2_id === userId,
    );
  }

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .or(`player1_id.eq.${userId},player2_id.eq.${userId}`)
    .order('updated_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data || []).map(normalizeGameRecord);
}

export async function acceptGameInvite(gameId) {
  if (!isSupabaseConfigured) {
    const games = readCollection(STORAGE_KEYS.games);
    const nextGames = games.map((game) =>
      game.id === gameId
        ? {
            ...game,
            status: GAME_STATUS.ACTIVE,
            game_state: {
              ...game.game_state,
              status: GAME_STATUS.ACTIVE,
            },
            updated_at: new Date().toISOString(),
          }
        : game,
    );
    writeCollection(STORAGE_KEYS.games, nextGames);
    return nextGames.find((game) => game.id === gameId);
  }

  const existing = await getGameById(gameId);
  const { data, error } = await supabase
    .from('games')
    .update({
      status: GAME_STATUS.ACTIVE,
      game_state: {
        ...(existing?.game_state || {}),
        status: GAME_STATUS.ACTIVE,
      },
      updated_at: new Date().toISOString(),
    })
    .eq('id', gameId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function declineGameInvite(gameId) {
  if (!isSupabaseConfigured) {
    const nextGames = readCollection(STORAGE_KEYS.games).filter((game) => game.id !== gameId);
    writeCollection(STORAGE_KEYS.games, nextGames);
    return true;
  }

  const { error } = await supabase.from('games').delete().eq('id', gameId);

  if (error) {
    throw error;
  }

  return true;
}

export async function getGameById(gameId) {
  if (!gameId) {
    return null;
  }

  if (!isSupabaseConfigured) {
    return readCollection(STORAGE_KEYS.games).find((game) => game.id === gameId) || null;
  }

  const { data, error } = await supabase.from('games').select('*').eq('id', gameId).maybeSingle();

  if (error) {
    throw error;
  }

  return normalizeGameRecord(data);
}

export function subscribeToGame(gameId, callback) {
  if (!gameId) {
    return () => {};
  }

  if (!isSupabaseConfigured) {
    const handler = () => {
      const game = readCollection(STORAGE_KEYS.games).find((entry) => entry.id === gameId);
      if (game) {
        callback(game);
      }
    };

    realtimeTarget.addEventListener(`storage:${STORAGE_KEYS.games}`, handler);
    window.addEventListener('storage', handler);

    return () => {
      realtimeTarget.removeEventListener(`storage:${STORAGE_KEYS.games}`, handler);
      window.removeEventListener('storage', handler);
    };
  }

  const emitGame = async () => {
    const game = await getGameById(gameId);
    if (game) {
      callback(game);
    }
  };

  const channel = supabase
    .channel(`game:${gameId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'games',
        filter: `id=eq.${gameId}`,
      },
      emitGame,
    )
    .subscribe();

  const pollId = window.setInterval(emitGame, 650);

  return () => {
    window.clearInterval(pollId);
    supabase.removeChannel(channel);
  };
}
