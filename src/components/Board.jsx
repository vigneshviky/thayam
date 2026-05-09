import { BOARD_SIZE, BOARD_MARKERS, PLAYER_META, SAFE_CELLS } from '../game/constants';
import { CENTER_COORD, coordKey, getPieceCoord, INNER_PATH, OUTER_PATH, PLAYER_PATHS } from '../game/path';
import Cell from './Cell';

function buildCells() {
  const markers = new Map(BOARD_MARKERS.map((marker) => [coordKey(marker), marker.label]));

  return Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => {
    const x = index % BOARD_SIZE;
    const y = Math.floor(index / BOARD_SIZE);
    return { x, y, label: markers.get(`${x}-${y}`) || '' };
  });
}

const cells = buildCells();
const safeKeys = new Set(SAFE_CELLS.map(coordKey));
const outerKeys = new Set(OUTER_PATH.map(coordKey));
const innerKeys = new Set(INNER_PATH.map(coordKey));
const safeTintMap = new Map(
  Object.values(PLAYER_META).map((player) => [coordKey(player.entryCoord), { color: player.color, accent: player.accent }]),
);

export default function Board({ state, validMoves, onSelectPiece, playerKey, rotation = 0 }) {
  const piecesByCell = new Map();
  const homePieces = [];
  const lastMoveKey = state.lastMove?.to ? coordKey(state.lastMove.to) : '';
  const safeEnabled = state.mode !== 'sprint';
  const innerGateMap = new Map(
    Object.entries(state.players).map(([ownerKey, player]) => {
      const gateCoord = PLAYER_PATHS[ownerKey]?.[24];
      return [
        coordKey(gateCoord),
        {
          playerKey: ownerKey,
          locked: state.mode === 'classic' ? !player.hasCut : false,
          color: PLAYER_META[ownerKey].color,
          accent: PLAYER_META[ownerKey].accent,
        },
      ];
    }),
  );

  Object.entries(state.players).forEach(([ownerKey, player]) => {
    player.pieces.forEach((piece) => {
      if (piece.stage === 'yard') return;

      if (piece.stage === 'home') {
        homePieces.push({
          id: piece.id,
          index: piece.number ?? piece.index,
          playerKey: ownerKey,
        });
        return;
      }

      const coord = getPieceCoord(piece, ownerKey);
      if (!coord) return;

      const key = coordKey(coord);
      const list = piecesByCell.get(key) || [];

      list.push({
        id: piece.id,
        index: piece.number ?? piece.index,
        playerKey: ownerKey,
        active: validMoves.includes(piece.id) && ownerKey === playerKey,
        cutFlash: state.lastMove?.victims?.includes(piece.id),
        moving: state.lastMove?.pieceId === piece.id && coordKey(state.lastMove?.to || {}) === key,
      });

      piecesByCell.set(key, list);
    });
  });

  return (
    <section className="board-shell" style={{ '--board-rotation': `${rotation}deg`, '--board-counter-rotation': `${-rotation}deg` }}>
      <div className={`board ${rotation ? 'board--rotated' : ''}`}>
        {cells.map((cell) => {
          const key = coordKey(cell);

          return (
            <Cell
              key={key}
              cell={cell}
              pieces={piecesByCell.get(key) || []}
              homePieces={key === coordKey(CENTER_COORD) ? homePieces : []}
              isOuterPath={outerKeys.has(key)}
              isInnerPath={innerKeys.has(key)}
              isSafe={safeEnabled && safeKeys.has(key)}
              isCenter={key === coordKey(CENTER_COORD)}
              isHighlight={(piecesByCell.get(key) || []).some((piece) => piece.active)}
              isLastMove={key === lastMoveKey}
              safeTint={safeTintMap.get(key) || null}
              innerGate={innerGateMap.get(key) || null}
              onSelectPiece={onSelectPiece}
            />
          );
        })}
      </div>
    </section>
  );
}
