import { PLAYER_ORDER, SAFE_CELLS } from './constants';

const letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

function toCoord(cell) {
  return {
    x: letters.indexOf(cell[0]),
    y: Number(cell[1]) - 1,
  };
}

function rotateCoord({ x, y }, angle) {
  if (angle === 90) {
    return { x: y, y: 6 - x };
  }

  if (angle === 180) {
    return { x: 6 - x, y: 6 - y };
  }

  if (angle === 270) {
    return { x: 6 - y, y: x };
  }

  return { x, y };
}

function rotatePath(path, angle) {
  return path.map((coord) => rotateCoord(coord, angle));
}

export function coordKey(coord) {
  return `${coord.x}-${coord.y}`;
}

const PLAYER_ONE_PATH = [
  'd7',
  'e7',
  'f7',
  'g7',
  'g6',
  'g5',
  'g4',
  'g3',
  'g2',
  'g1',
  'f1',
  'e1',
  'd1',
  'c1',
  'b1',
  'a1',
  'a2',
  'a3',
  'a4',
  'a5',
  'a6',
  'a7',
  'b7',
  'c7',
  'b6',
  'b5',
  'b4',
  'b3',
  'b2',
  'c2',
  'd2',
  'e2',
  'f2',
  'f3',
  'f4',
  'f5',
  'f6',
  'e6',
  'd6',
  'c6',
  'c5',
  'c4',
  'c3',
  'd3',
  'e3',
  'e4',
  'e5',
  'd5',
].map(toCoord);

const PLAYER_ANGLE = {
  player1: 0,
  player2: 180,
  player3: 90,
  player4: 270,
};

export const PLAYER_PATHS = PLAYER_ORDER.reduce((accumulator, playerKey) => {
  accumulator[playerKey] = rotatePath(PLAYER_ONE_PATH, PLAYER_ANGLE[playerKey]);
  return accumulator;
}, {});

export const CENTER_COORD = { x: 3, y: 3 };
export const SAFE_COORD_KEYS = new Set(SAFE_CELLS.map(coordKey));

export function getPieceCoord(piece, playerKey) {
  if (!piece || piece.zone === 'yard' || piece.index < 0) {
    return null;
  }

  if (piece.zone === 'home') {
    return CENTER_COORD;
  }

  return PLAYER_PATHS[playerKey]?.[piece.index] || CENTER_COORD;
}

export function getPathLength(playerKey) {
  return PLAYER_PATHS[playerKey]?.length || 0;
}

export const PATH = {
  outer: PLAYER_ONE_PATH.slice(0, 24),
  inner: PLAYER_ORDER.map((playerKey) => PLAYER_PATHS[playerKey].slice(24)),
  entry: [0, 0, 0, 0],
};

export const OUTER_PATH = PLAYER_ONE_PATH.slice(0, 24);
export const INNER_PATH = PLAYER_ONE_PATH.slice(24);
export const ENTRY = { player1: 0, player2: 0, player3: 0, player4: 0 };
