import { isSupabaseConfigured, supabase } from './supabaseClient';
import { createRoomGame } from './gameService';
import { ensureUserProfile } from './friendService';

const STORAGE_KEYS = {
  rooms: 'thayam-rooms',
  roomPlayers: 'thayam-room-players',
  roomUserId: 'thayam-room-user-id',
  roomDisplayName: 'thayam-room-display-name',
  roomGameMode: 'thayam-room-game-mode',
  roomPlayerCount: 'thayam-room-player-count',
  roomPlayerSetup: 'thayam-room-player-setup',
};

const realtimeTarget = typeof window !== 'undefined' ? window : new EventTarget();

const ROOM_SETUP_ERROR =
  'Supabase room tables are missing. Create `rooms` and `room_players` in your Supabase SQL editor, then try again.';

function normalizeRoomError(error) {
  if (!error) {
    return error;
  }

  const details = [error.code, error.message, error.details, error.hint]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    error.status === 404 ||
    details.includes('relation') ||
    details.includes('rooms') ||
    details.includes('room_players') ||
    details.includes('pgrst')
  ) {
    return new Error(ROOM_SETUP_ERROR);
  }

  return error;
}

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

function buildRoomUsername(displayName, userId) {
  const trimmed = (displayName || 'Player').trim() || 'Player';
  return `${trimmed}__${userId.slice(0, 8)}`;
}

function extractDisplayName(username, fallback = 'Player') {
  if (!username) {
    return fallback;
  }

  return username.split('__')[0] || fallback;
}

export function getRoomDisplayName() {
  if (typeof window === 'undefined') {
    return '';
  }

  return window.localStorage.getItem(STORAGE_KEYS.roomDisplayName) || '';
}

export function setRoomDisplayName(name) {
  if (typeof window === 'undefined') {
    return;
  }

  const nextName = name.trim();
  if (!nextName) {
    window.localStorage.removeItem(STORAGE_KEYS.roomDisplayName);
    return;
  }

  window.localStorage.setItem(STORAGE_KEYS.roomDisplayName, nextName);
}

export function getRoomGameMode() {
  if (typeof window === 'undefined') {
    return 'classic';
  }

  return window.localStorage.getItem(STORAGE_KEYS.roomGameMode) || 'classic';
}

export function setRoomGameMode(mode) {
  if (typeof window === 'undefined') {
    return;
  }

  if (!mode) {
    window.localStorage.removeItem(STORAGE_KEYS.roomGameMode);
    return;
  }

  window.localStorage.setItem(STORAGE_KEYS.roomGameMode, mode);
}

export function getRoomPlayerCount() {
  if (typeof window === 'undefined') {
    return 4;
  }

  const count = window.localStorage.getItem(STORAGE_KEYS.roomPlayerCount);
  return count ? parseInt(count, 10) : 4;
}

export function setRoomPlayerCount(count) {
  if (typeof window === 'undefined') {
    return;
  }

  if (!count) {
    window.localStorage.removeItem(STORAGE_KEYS.roomPlayerCount);
    return;
  }

  window.localStorage.setItem(STORAGE_KEYS.roomPlayerCount, String(count));
}

export function getRoomPlayerSetup() {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEYS.roomPlayerSetup) || '[]');
  } catch {
    return [];
  }
}

export function setRoomPlayerSetup(setup) {
  if (typeof window === 'undefined') {
    return;
  }

  if (!Array.isArray(setup) || !setup.length) {
    window.localStorage.removeItem(STORAGE_KEYS.roomPlayerSetup);
    return;
  }

  window.localStorage.setItem(STORAGE_KEYS.roomPlayerSetup, JSON.stringify(setup));
}

export function getOrCreateRoomUser() {
  if (typeof window === 'undefined') {
    return 'local-room-user';
  }

  const existing = window.localStorage.getItem(STORAGE_KEYS.roomUserId);
  if (existing) {
    return existing;
  }

  if (isSupabaseConfigured) {
    return null;
  }

  const nextUserId = crypto.randomUUID();
  window.localStorage.setItem(STORAGE_KEYS.roomUserId, nextUserId);
  return nextUserId;
}

export async function ensureRoomUser(displayName = getRoomDisplayName()) {
  if (typeof window === 'undefined') {
    return 'local-room-user';
  }

  if (!isSupabaseConfigured) {
    const existing = window.localStorage.getItem(STORAGE_KEYS.roomUserId);
    if (existing) {
      return existing;
    }

    const nextUserId = crypto.randomUUID();
    window.localStorage.setItem(STORAGE_KEYS.roomUserId, nextUserId);
    return nextUserId;
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw sessionError;
  }

  const currentUser = session?.user || null;

  if (currentUser?.id) {
    await ensureUserProfile({
      id: currentUser.id,
      username: buildRoomUsername(displayName || currentUser.user_metadata?.username || 'Player', currentUser.id),
      normalize: false,
    });
    window.localStorage.setItem(STORAGE_KEYS.roomUserId, currentUser.id);
    if (displayName) {
      setRoomDisplayName(displayName);
    }
    return currentUser.id;
  }

  const { data, error } = await supabase.auth.signInAnonymously();

  if (error) {
    throw error;
  }

  const nextUserId = data.user?.id;
  if (!nextUserId) {
    throw new Error('Unable to create anonymous room user.');
  }

  await ensureUserProfile({
    id: nextUserId,
    username: buildRoomUsername(displayName || data.user.user_metadata?.username || 'Player', nextUserId),
    normalize: false,
  });
  window.localStorage.setItem(STORAGE_KEYS.roomUserId, nextUserId);
  if (displayName) {
    setRoomDisplayName(displayName);
  }
  return nextUserId;
}

function normalizeRoom(room) {
  return {
    ...room,
    status: room.status || 'waiting',
  };
}

function withPlayers(room, players) {
  return {
    ...normalizeRoom(room),
    players: (players || []).sort((left, right) => left.seat - right.seat),
  };
}

function getSeatPlan(playerCount, setup = []) {
  const seatLimit = Math.min(4, Math.max(2, Number(playerCount) || 4));
  return Array.from({ length: seatLimit }, (_, seat) => ({
    seat,
    type: (setup[seat] || 'human') === 'bot' ? 'bot' : 'human',
  }));
}

async function fetchRoomPlayers(roomId) {
  if (!isSupabaseConfigured) {
    return readCollection(STORAGE_KEYS.roomPlayers).filter((entry) => entry.room_id === roomId);
  }

  const { data, error } = await supabase
    .from('room_players')
    .select('*')
    .eq('room_id', roomId)
    .order('seat', { ascending: true });

  if (error) {
    throw normalizeRoomError(error);
  }

  const players = data || [];

  if (!players.length) {
    return players;
  }

  const { data: userRows, error: usersError } = await supabase
    .from('users')
    .select('id,username')
    .in(
      'id',
      players.map((player) => player.user_id),
    );

  if (usersError) {
    throw normalizeRoomError(usersError);
  }

  const userMap = new Map((userRows || []).map((user) => [user.id, user]));

  return players.map((player) => ({
    ...player,
    display_name: extractDisplayName(userMap.get(player.user_id)?.username, `Player ${player.seat + 1}`),
  }));
}

export async function getRoomById(roomId) {
  if (!roomId) {
    return null;
  }

  if (!isSupabaseConfigured) {
    const room = readCollection(STORAGE_KEYS.rooms).find((entry) => entry.id === roomId);
    if (!room) {
      return null;
    }

    return withPlayers(room, await fetchRoomPlayers(roomId));
  }

  const { data, error } = await supabase.from('rooms').select('*').eq('id', roomId).maybeSingle();

  if (error) {
    throw normalizeRoomError(error);
  }

  if (!data) {
    return null;
  }

  return withPlayers(data, await fetchRoomPlayers(roomId));
}

export async function createRoom(displayName = getRoomDisplayName(), gameMode = 'classic', playerCount = 4, playerSetup = []) {
  const hostId = await ensureRoomUser(displayName);
  const roomId = crypto.randomUUID();
  const roomPayload = {
    id: roomId,
    host_id: hostId,
    status: 'waiting',
    game_mode: gameMode || 'classic',
    player_count: Number(playerCount) || 4,
  };
  const playerPayload = {
    id: crypto.randomUUID(),
    room_id: roomId,
    user_id: hostId,
    seat: 0,
  };

  // Store game settings in localStorage for retrieval
  setRoomGameMode(gameMode || 'classic');
  setRoomPlayerCount(playerCount || 4);
  setRoomPlayerSetup(playerSetup);

  if (!isSupabaseConfigured) {
    writeCollection(STORAGE_KEYS.rooms, [roomPayload, ...readCollection(STORAGE_KEYS.rooms)]);
    writeCollection(STORAGE_KEYS.roomPlayers, [playerPayload, ...readCollection(STORAGE_KEYS.roomPlayers)]);
    return withPlayers(roomPayload, [playerPayload]);
  }

  let room = null;
  let roomError = null;

  ({ data: room, error: roomError } = await supabase.from('rooms').insert(roomPayload).select().single());

  if (roomError && `${roomError.message || ''}`.toLowerCase().includes('game_mode')) {
    const fallbackPayload = {
      id: roomId,
      host_id: hostId,
      status: 'waiting',
    };

    ({ data: room, error: roomError } = await supabase.from('rooms').insert(fallbackPayload).select().single());

    if (!roomError && room) {
      room = {
        ...room,
        game_mode: gameMode || 'classic',
        player_count: Number(playerCount) || 4,
      };
    }
  }

  if (roomError) {
    throw normalizeRoomError(roomError);
  }

  const { error: playerError } = await supabase.from('room_players').insert(playerPayload);

  if (playerError) {
    throw normalizeRoomError(playerError);
  }

  return withPlayers(
    {
      ...room,
      game_mode: room.game_mode || gameMode || 'classic',
      player_count: room.player_count || Number(playerCount) || 4,
    },
    [playerPayload],
  );
}

export async function joinRoom(roomId, displayName = getRoomDisplayName()) {
  const userId = await ensureRoomUser(displayName);
  const room = await getRoomById(roomId);

  if (!room) {
    throw new Error('Room not found.');
  }

  const existingSeat = room.players.find((player) => player.user_id === userId);
  if (existingSeat) {
    return room;
  }

  const setup = getRoomPlayerSetup();
  const seatPlan = getSeatPlan(room.player_count || getRoomPlayerCount(), setup);
  const humanSeatIndexes = seatPlan.filter((entry) => entry.type === 'human').map((entry) => entry.seat);

  if (room.players.filter((player) => !String(player.user_id || '').startsWith('bot:')).length >= humanSeatIndexes.length) {
    throw new Error('Room is full.');
  }

  const nextSeat = humanSeatIndexes.find((seat) => !room.players.some((player) => player.seat === seat));
  if (nextSeat == null) {
    throw new Error('Room is full.');
  }
  const playerPayload = {
    id: crypto.randomUUID(),
    room_id: roomId,
    user_id: userId,
    seat: nextSeat,
  };

  if (!isSupabaseConfigured) {
    writeCollection(STORAGE_KEYS.roomPlayers, [playerPayload, ...readCollection(STORAGE_KEYS.roomPlayers)]);
    return withPlayers(room, [...room.players, playerPayload]);
  }

  const { error } = await supabase.from('room_players').insert(playerPayload);

  if (error) {
    throw normalizeRoomError(error);
  }

  return withPlayers(room, [...room.players, playerPayload]);
}

export async function startRoom(roomId, options = {}) {
  if (!roomId) {
    throw new Error('Room id is required.');
  }

  const room = await getRoomById(roomId);
  if (!room) {
    throw new Error('Room not found.');
  }

  const selectedCount = Number(options.playerCount) || room.player_count || getRoomPlayerCount();
  const selectedSetup = Array.isArray(options.playerSetup) && options.playerSetup.length ? options.playerSetup : getRoomPlayerSetup();
  const seatPlan = getSeatPlan(selectedCount, selectedSetup);
  const humanSeats = seatPlan.filter((entry) => entry.type === 'human').map((entry) => entry.seat);
  const humanPlayers = (room.players || []).filter((player) => humanSeats.includes(player.seat));

  if (humanPlayers.length < 2) {
    throw new Error('At least 2 players are required to start.');
  }

  const missingHumanSeat = humanSeats.find((seat) => !room.players?.some((player) => player.seat === seat));
  if (missingHumanSeat != null) {
    throw new Error(`Waiting for Player ${missingHumanSeat + 1} to join.`);
  }

  await createRoomGame({
    roomId,
    players: room.players,
    mode: options.mode || room.game_mode || getRoomGameMode(),
    playerCount: selectedCount,
    playerSetup: selectedSetup,
  });

  if (!isSupabaseConfigured) {
    const rooms = readCollection(STORAGE_KEYS.rooms);
    const nextRooms = rooms.map((room) =>
      room.id === roomId
        ? {
            ...room,
            status: 'active',
          }
        : room,
    );
    writeCollection(STORAGE_KEYS.rooms, nextRooms);
    return nextRooms.find((room) => room.id === roomId) || null;
  }

  const { data, error } = await supabase
    .from('rooms')
    .update({ status: 'active' })
    .eq('id', roomId)
    .select()
    .single();

  if (error) {
    throw normalizeRoomError(error);
  }

  return data;
}

export function subscribeToRoom(roomId, callback) {
  if (!roomId) {
    return () => {};
  }

  if (!isSupabaseConfigured) {
    const handler = async () => {
      const room = await getRoomById(roomId);
      if (room) {
        callback(room);
      }
    };

    realtimeTarget.addEventListener(`storage:${STORAGE_KEYS.rooms}`, handler);
    realtimeTarget.addEventListener(`storage:${STORAGE_KEYS.roomPlayers}`, handler);
    window.addEventListener('storage', handler);

    return () => {
      realtimeTarget.removeEventListener(`storage:${STORAGE_KEYS.rooms}`, handler);
      realtimeTarget.removeEventListener(`storage:${STORAGE_KEYS.roomPlayers}`, handler);
      window.removeEventListener('storage', handler);
    };
  }

  const emitRoom = async () => {
    const room = await getRoomById(roomId);
    if (room) {
      callback(room);
    }
  };

  const channel = supabase
    .channel(`room:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'room_players',
        filter: `room_id=eq.${roomId}`,
      },
      () => {
        emitRoom().catch(() => {});
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'rooms',
        filter: `id=eq.${roomId}`,
      },
      () => {
        emitRoom().catch(() => {});
      },
    )
    .subscribe();

  emitRoom().catch(() => {});
  const pollId = window.setInterval(() => {
    emitRoom().catch(() => {});
  }, 1000);

  return () => {
    window.clearInterval(pollId);
    supabase.removeChannel(channel);
  };
}
