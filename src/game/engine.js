import { DICE_VALUES, GAME_MODES, GAME_STATUS, MODE_META, PLAYER_META, PLAYER_ORDER, TURN_ORDER } from './constants';
import { OUTER_PATH, SAFE_COORD_KEYS, coordKey, getPieceCoord, getPathLength } from './path';
function cloneState(state) {
  return typeof structuredClone === 'function'
    ? structuredClone(state)
    : JSON.parse(JSON.stringify(state));
}

function syncPiece(piece) {
  piece.state = piece.zone;
  piece.stage = piece.zone;
  return piece;
}

function syncPlayer(player) {
  player.innerUnlocked = player.hasCut;
  player.pieces.forEach(syncPiece);
  return player;
}

function syncState(state) {
  Object.values(state.players).forEach(syncPlayer);
  return state;
}

function appendLog(state, message) {
  state.logs = [message, ...(state.logs || [])].slice(0, 20);
}

function sendPieceToYard(piece) {
  piece.zone = 'yard';
  piece.index = -1;
  syncPiece(piece);
}

function getPlayerOrder(state) {
  if (Array.isArray(state?.playerOrder) && state.playerOrder.length) {
    return state.playerOrder;
  }

  const playerKeys = Object.keys(state?.players || {});
  return playerKeys.length ? playerKeys : PLAYER_ORDER.slice(0, 2);
}

function getPlayerKey(state, playerIndex = 0) {
  return getPlayerOrder(state)[playerIndex] || null;
}

function getPlayerIndex(state, playerKey) {
  return getPlayerOrder(state).indexOf(playerKey);
}

function getPlayerLabel(state, playerKey) {
  return state.players[playerKey]?.label || PLAYER_META[playerKey]?.label || playerKey;
}

function getModeConfig(state) {
  return MODE_META[state?.mode || GAME_MODES.CLASSIC] || MODE_META[GAME_MODES.CLASSIC];
}

function isSafeCoord(coord) {
  return coord ? SAFE_COORD_KEYS.has(coordKey(coord)) : false;
}

function createPiece(playerKey, number) {
  return syncPiece({
    id: `${playerKey}-piece-${number + 1}`,
    number,
    zone: 'yard',
    index: -1,
  });
}

function createPlayerState(playerKey, identity = {}, modeConfig = MODE_META[GAME_MODES.CLASSIC]) {
  return syncPlayer({
    key: playerKey,
    label: identity.username || PLAYER_META[playerKey].label,
    color: PLAYER_META[playerKey].color,
    accent: PLAYER_META[playerKey].accent,
    userId: identity.id || null,
    username: identity.username || '',
    pieces: Array.from({ length: modeConfig.piecesPerPlayer }, (_, index) => createPiece(playerKey, index)),
    hasCut: false,
  });
}

function isExtraTurnRoll(state, dice) {
  if ((state?.mode || GAME_MODES.CLASSIC) === GAME_MODES.SPRINT) {
    return new Set([6, 12]).has(dice);
  }

  return new Set([1, 5, 6, 12]).has(dice);
}

function validateDice(dice) {
  return DICE_VALUES.includes(dice);
}

function isFirstEntry(player) {
  return player.pieces.every((piece) => piece.zone === 'yard');
}

function canEnterFromYard(player, dice, modeConfig) {
  if (modeConfig.key === GAME_MODES.SPRINT) {
    return dice === 1 || dice === 5;
  }

  if (isFirstEntry(player)) {
    return dice === 1;
  }

  return dice === 1 || dice === 5;
}

function getOccupantsAtCoord(state, coord, ignore = null) {
  const targetKey = coordKey(coord);
  const occupants = [];

  for (const playerKey of getPlayerOrder(state)) {
    const player = state.players[playerKey];

    player.pieces.forEach((piece, pieceIndex) => {
      if (piece.zone === 'yard' || piece.zone === 'home') {
        return;
      }

      if (
        ignore &&
        ignore.playerKey === playerKey &&
        ignore.pieceIndex === pieceIndex
      ) {
        return;
      }

      const pieceCoord = getPieceCoord(piece, playerKey);
      if (pieceCoord && coordKey(pieceCoord) === targetKey) {
        occupants.push({ playerKey, pieceIndex, piece });
      }
    });
  }

  return occupants;
}

function buildMoveTarget(state, playerKey, piece, dice) {
  const pathLength = getPathLength(playerKey);
  const outerLength = OUTER_PATH.length;
  const modeConfig = getModeConfig(state);

  if (piece.zone === 'home') return null;

  if (piece.zone === 'yard') {
    if (!canEnterFromYard(state.players[playerKey], dice, modeConfig)) {
      return null;
    }

    return {
      zone: 'path',
      index: 0,
      coord: getPieceCoord({ zone: 'path', index: 0 }, playerKey),
    };
  }

  const nextIndex = piece.index + dice;

  if (
    modeConfig.requiresCutToUnlock &&
    piece.index < outerLength &&
    nextIndex >= outerLength &&
    !state.players[playerKey].hasCut
  ) {
    return null;
  }

  if (nextIndex > pathLength) {
    return null;
  }

  const zone = nextIndex === pathLength ? 'home' : 'path';

  return {
    zone,
    index: nextIndex,
    coord: getPieceCoord({ zone, index: nextIndex }, playerKey),
  };
}

function isBlockedMove(state, playerKey, pieceIndex, target) {
  const modeConfig = getModeConfig(state);

  if (!target || target.zone === 'home') {
    return false;
  }

  const occupants = getOccupantsAtCoord(state, target.coord, { playerKey, pieceIndex });

  if (!occupants.length) {
    return false;
  }

  if (modeConfig.safeCellsEnabled && isSafeCoord(target.coord)) {
    return false;
  }

  if (occupants.some((occupant) => occupant.playerKey === playerKey)) {
    return true;
  }

  return false;
}

export function createGameState(players = null, options = {}) {
  const configuredPlayers = players && Object.keys(players).length ? players : null;
  const requestedCount = Math.min(4, Math.max(2, Number(options.playerCount) || (configuredPlayers ? Object.keys(configuredPlayers).length : 2)));
  const mode = options.mode || GAME_MODES.CLASSIC;
  const modeConfig = MODE_META[mode] || MODE_META[GAME_MODES.CLASSIC];
  const activePlayerKeys = configuredPlayers
    ? TURN_ORDER.filter((playerKey) => configuredPlayers[playerKey])
    : TURN_ORDER.slice(0, requestedCount);

  return syncState({
    mode,
    modeLabel: modeConfig.label,
    playerCount: activePlayerKeys.length,
    status: GAME_STATUS.WAITING,
    currentTurn: activePlayerKeys[0],
    currentRoll: null,
    lastRoll: null,
    lastRollBlocked: false,
    pendingSkip: null,
    lastMove: null,
    winner: null,
    turnCount: 1,
    playerOrder: activePlayerKeys,
    players: activePlayerKeys.reduce((accumulator, playerKey) => {
      accumulator[playerKey] = createPlayerState(playerKey, configuredPlayers?.[playerKey], modeConfig);
      return accumulator;
    }, {}),
    logs: ['Match lobby created.'],
    updatedAt: new Date().toISOString(),
  });
}

export function rollDice(random = Math.random) {
  const rollIndex = Math.floor(random() * DICE_VALUES.length);
  return DICE_VALUES[rollIndex];
}

export function getValidMoves(state, playerIndex, dice) {
  if (!validateDice(dice)) {
    return [];
  }

  const playerKey = getPlayerKey(state, playerIndex);
  const player = state.players[playerKey];

  if (!player) {
    return [];
  }

  const yardIndexes = player.pieces
    .map((piece, pieceIndex) => ({ piece, pieceIndex }))
    .filter(({ piece }) => piece.zone === 'yard');

  return player.pieces
    .map((piece, pieceIndex) => ({
      pieceIndex,
      target: buildMoveTarget(state, playerKey, piece, dice),
    }))
    .filter(({ pieceIndex, target }) => target && !isBlockedMove(state, playerKey, pieceIndex, target))
    .map(({ pieceIndex }) => pieceIndex);
}

export function applyCut(state, position) {
  const modeConfig = getModeConfig(state);

  if (!position?.coord || position.zone === 'home') {
    return { didCut: false, victims: [] };
  }

  if (modeConfig.safeCellsEnabled && isSafeCoord(position.coord)) {
    return { didCut: false, victims: [] };
  }

  const occupants = getOccupantsAtCoord(state, position.coord, {
    playerKey: position.playerKey,
    pieceIndex: position.pieceIndex,
  }).filter((occupant) => occupant.playerKey !== position.playerKey);

  if (!occupants.length) {
    return { didCut: false, victims: [] };
  }

  const victims = occupants.map((occupant) => state.players[occupant.playerKey].pieces[occupant.pieceIndex].id);

  occupants.forEach((occupant) => {
    const opponentPiece = state.players[occupant.playerKey].pieces[occupant.pieceIndex];
    sendPieceToYard(opponentPiece);
  });

  if (modeConfig.requiresCutToUnlock) {
    state.players[position.playerKey].hasCut = true;
    state.players[position.playerKey].innerUnlocked = true;
  }

  return {
    didCut: true,
    victims,
  };
}

export function nextTurn(state, dice, didCut) {
  const nextState = cloneState(state);
  const order = getPlayerOrder(nextState);
  const keepTurn = didCut || isExtraTurnRoll(nextState, dice);

  if (!keepTurn) {
    const currentIndex = order.indexOf(nextState.currentTurn);
    nextState.currentTurn = order[(currentIndex + 1) % order.length];
    nextState.turnCount += 1;
  }

  nextState.currentRoll = null;
  nextState.lastRoll = null;
  nextState.lastRollBlocked = false;
  nextState.pendingSkip = null;
  nextState.updatedAt = new Date().toISOString();
  return syncState(nextState);
}

export function finalizePendingSkip(state) {
  if (!state?.pendingSkip?.nextTurn) {
    return syncState(cloneState(state));
  }

  const nextState = cloneState(state);
  nextState.currentTurn = nextState.pendingSkip.nextTurn;
  nextState.turnCount += 1;
  nextState.currentRoll = null;
  nextState.lastRoll = null;
  nextState.lastRollBlocked = false;
  nextState.pendingSkip = null;
  nextState.updatedAt = new Date().toISOString();
  return syncState(nextState);
}

export function checkWin(state) {
  const modeConfig = getModeConfig(state);

  return getPlayerOrder(state).find((playerKey) =>
    state.players[playerKey].pieces.filter((piece) => piece.zone === 'home').length >= modeConfig.winTarget,
  ) || null;
}

export function movePiece(state, playerIndex, pieceIndex, dice) {
  if (!validateDice(dice)) {
    throw new Error('Invalid dice roll.');
  }

  const playerKey = getPlayerKey(state, playerIndex);
  const player = state.players[playerKey];

  if (!player || pieceIndex < 0 || pieceIndex >= player.pieces.length) {
    throw new Error('Invalid move.');
  }

  const validMoves = getValidMoves(state, playerIndex, dice);
  if (!validMoves.includes(pieceIndex)) {
    throw new Error('Selected piece cannot move with the current roll.');
  }

  const nextState = cloneState(state);
  const nextPlayer = nextState.players[playerKey];
  const piece = nextPlayer.pieces[pieceIndex];
  const from = getPieceCoord(piece, playerKey);
  const target = buildMoveTarget(nextState, playerKey, piece, dice);

  piece.zone = target.zone;
  piece.index = target.index;
  syncPiece(piece);

  const cutResult = applyCut(nextState, {
    ...target,
    playerKey,
    pieceIndex,
  });
  const to = getPieceCoord(piece, playerKey);
  const winner = checkWin(nextState);

  nextState.lastMove = {
    playerKey,
    pieceId: piece.id,
    rollValue: dice,
    from,
    to,
    cut: cutResult.didCut,
    victims: cutResult.victims,
    enteredInner: target.zone === 'inner',
    reachedHome: target.zone === 'home',
    extraTurn: cutResult.didCut || isExtraTurnRoll(nextState, dice),
  };
  nextState.currentRoll = dice;
  nextState.lastRoll = dice;
  nextState.lastRollBlocked = false;
  nextState.pendingSkip = null;
  nextState.status = winner ? GAME_STATUS.FINISHED : GAME_STATUS.ACTIVE;
  nextState.winner = winner;
  nextState.updatedAt = new Date().toISOString();

  appendLog(
    nextState,
    `${getPlayerLabel(nextState, playerKey)} moved ${(piece.number ?? pieceIndex) + 1} by ${dice}${cutResult.didCut ? ' and cut an opponent.' : '.'}`,
  );

  if (winner) {
    appendLog(nextState, `${getPlayerLabel(nextState, winner)} won the match.`);
    return syncState(nextState);
  }

  return nextTurn(nextState, dice, cutResult.didCut);
}

export function applyRoll(state, dice, playerIndex = getPlayerIndex(state, state.currentTurn)) {
  if (!validateDice(dice)) {
    throw new Error('Invalid dice roll.');
  }

  const playerKey = getPlayerKey(state, playerIndex);
  const nextState = cloneState(state);
  nextState.currentTurn = playerKey;
  nextState.currentRoll = dice;
  nextState.lastRoll = dice;
  nextState.lastRollBlocked = false;
  nextState.updatedAt = new Date().toISOString();

  const validMoves = getValidMoves(nextState, playerIndex, dice);

  if (!validMoves.length) {
    appendLog(nextState, `${getPlayerLabel(nextState, playerKey)} rolled ${dice} but had no valid move.`);
    const order = getPlayerOrder(nextState);
    const currentIndex = order.indexOf(nextState.currentTurn);
    nextState.lastRoll = dice;
    nextState.lastRollBlocked = true;
    nextState.pendingSkip = {
      nextTurn: order[(currentIndex + 1) % order.length],
      startedAt: Date.now(),
    };
    return syncState(nextState);
  }

  return syncState(nextState);
}

export function describeBoard(state) {
  return getPlayerOrder(state).flatMap((playerKey) =>
    state.players[playerKey].pieces
      .filter((piece) => piece.zone !== 'yard' && piece.zone !== 'home')
      .map((piece) => ({
        id: piece.id,
        playerKey,
        coord: getPieceCoord(piece, playerKey),
        stage: piece.zone,
        progress: piece.index ?? 0
      })),
  );
}
