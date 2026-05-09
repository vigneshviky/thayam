import { DICE_VALUES, PIECES_PER_PLAYER, PLAYER_META, PLAYER_ORDER } from './constants';
import { PATH } from './path';

export function isExtraTurnRoll(value) {
  return new Set([1, 5, 6, 12]).has(value);
}

function syncPiece(piece) {
  piece.stage = piece.state;
  return piece;
}

export function createPiece(playerKey, number) {
  return syncPiece({
    id: `${playerKey}-piece-${number + 1}`,
    number,
    state: 'yard',
    index: -1,
  });
}

export function createPlayerState(playerKey, identity = {}) {
  return {
    key: playerKey,
    label: identity.username || PLAYER_META[playerKey].label,
    color: PLAYER_META[playerKey].color,
    accent: PLAYER_META[playerKey].accent,
    userId: identity.id || null,
    username: identity.username || '',
    pieces: Array.from({ length: PIECES_PER_PLAYER }, (_, index) => createPiece(playerKey, index)),
    hasCut: false,
    innerUnlocked: false,
  };
}

export function getPlayerOrderFromState(state) {
  if (Array.isArray(state?.playerOrder) && state.playerOrder.length) {
    return state.playerOrder;
  }

  const playerKeys = Object.keys(state?.players || {});
  return playerKeys.length ? playerKeys : PLAYER_ORDER.slice(0, 2);
}

export function createInitialState(players = null) {
  const configuredPlayers = players && Object.keys(players).length ? players : null;
  const activePlayerKeys = configuredPlayers
    ? PLAYER_ORDER.filter((playerKey) => configuredPlayers[playerKey])
    : PLAYER_ORDER.slice(0, 2);

  return {
    status: 'waiting',
    currentTurn: activePlayerKeys[0],
    currentRoll: null,
    lastMove: null,
    winner: null,
    turnCount: 1,
    playerOrder: activePlayerKeys,
    players: activePlayerKeys.reduce((accumulator, playerKey) => {
      accumulator[playerKey] = createPlayerState(playerKey, configuredPlayers?.[playerKey]);
      return accumulator;
    }, {}),
    logs: ['Match lobby created.'],
    updatedAt: new Date().toISOString(),
  };
}

export function getPlayerProgress(piece, playerKey, playerOrder = PLAYER_ORDER) {
  if (piece.state === 'yard') {
    return -1;
  }

  const playerSlot = playerOrder.indexOf(playerKey);
  const entryIndex = PATH.entry[playerSlot];

  if (piece.state === 'outer') {
    return (piece.index - entryIndex + PATH.outer.length) % PATH.outer.length;
  }

  if (piece.state === 'inner') {
    return PATH.outer.length + piece.index + 1;
  }

  return PATH.outer.length + PATH.inner[playerSlot].length + 1;
}

export function validateRollValue(value) {
  return DICE_VALUES.includes(value);
}
