export const BOARD_SIZE = 7;
export const PIECES_PER_PLAYER = 6;
export const DICE_VALUES = [1, 2, 3, 4, 5, 6, 12];
export const EXTRA_TURN_VALUES = new Set([1, 5, 6, 12]);
export const GAME_MODES = {
  CLASSIC: 'classic',
  QUICK: 'quick',
  SPRINT: 'sprint',
};

export const MODE_META = {
  [GAME_MODES.CLASSIC]: {
    key: GAME_MODES.CLASSIC,
    label: 'Classic',
    piecesPerPlayer: 6,
    winTarget: 6,
    requiresCutToUnlock: true,
    safeCellsEnabled: true,
  },
  [GAME_MODES.QUICK]: {
    key: GAME_MODES.QUICK,
    label: 'Quick',
    piecesPerPlayer: 3,
    winTarget: 3,
    requiresCutToUnlock: true,
    safeCellsEnabled: true,
  },
  [GAME_MODES.SPRINT]: {
    key: GAME_MODES.SPRINT,
    label: 'Sprint',
    piecesPerPlayer: 1,
    winTarget: 1,
    requiresCutToUnlock: false,
    safeCellsEnabled: false,
  },
};
export const GAME_STATUS = {
  WAITING: 'waiting',
  ACTIVE: 'active',
  FINISHED: 'finished',
};

export const PLAYER_ORDER = ['player1', 'player2', 'player3', 'player4'];
export const TURN_ORDER = ['player1', 'player3', 'player2', 'player4'];

export const PLAYER_META = {
  player1: {
    key: 'player1',
    label: 'Red',
    color: '#ff6b6b',
    accent: '#ff8f70',
    entryIndex: 12,
    entryCoord: { x: 3, y: 6 },
    innerPath: [
      { x: 3, y: 5 },
      { x: 3, y: 4 },
    ],
  },
  player2: {
    key: 'player2',
    label: 'Green',
    color: '#4ddf9b',
    accent: '#8ef7c3',
    entryIndex: 0,
    entryCoord: { x: 3, y: 0 },
    innerPath: [
      { x: 3, y: 1 },
      { x: 3, y: 2 },
    ],
  },
  player3: {
    key: 'player3',
    label: 'Blue',
    color: '#4b6dff',
    accent: '#7f97ff',
    entryIndex: 18,
    entryCoord: { x: 6, y: 3 },
    innerPath: [
      { x: 5, y: 3 },
      { x: 4, y: 3 },
    ],
  },
  player4: {
    key: 'player4',
    label: 'Yellow',
    color: '#f2d35b',
    accent: '#ffe37d',
    entryIndex: 6,
    entryCoord: { x: 0, y: 3 },
    innerPath: [
      { x: 1, y: 3 },
      { x: 2, y: 3 },
    ],
  },
};

export const SAFE_CELLS = [
  { x: 3, y: 0 },
  { x: 6, y: 3 },
  { x: 3, y: 6 },
  { x: 0, y: 3 },
  { x: 1, y: 1 },
  { x: 5, y: 1 },
  { x: 5, y: 5 },
  { x: 1, y: 5 },
];

export const BOARD_MARKERS = [
  { x: 1, y: 1, label: '' },
  { x: 5, y: 1, label: '' },
  { x: 5, y: 5, label: '' },
  { x: 1, y: 5, label: '' },
];

export const ONLINE_STATES = ['online', 'away', 'offline'];
