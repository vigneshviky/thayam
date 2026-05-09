export default function Cell({
  cell,
  pieces,
  homePieces = [],
  isOuterPath,
  isInnerPath,
  isSafe,
  isCenter,
  isHighlight,
  isLastMove,
  safeTint,
  innerGate,
  onSelectPiece,
}) {
  const targetPiece = pieces.find((piece) => piece.active) || pieces[0];
  const visiblePieces = pieces.slice(0, 4);
  const stackOffsets = [
    { x: -8, y: -8 },
    { x: 8, y: -8 },
    { x: -8, y: 8 },
    { x: 8, y: 8 },
  ];
  const classes = [
    'board-cell',
    isOuterPath ? 'board-cell--path' : '',
    isInnerPath ? 'board-cell--inner' : '',
    isSafe ? 'board-cell--safe' : '',
    safeTint ? 'board-cell--player-safe' : '',
    innerGate ? 'board-cell--inner-gate' : '',
    innerGate?.locked ? 'board-cell--inner-gate-locked' : '',
    innerGate && !innerGate.locked ? 'board-cell--inner-gate-open' : '',
    isCenter ? 'board-cell--center' : '',
    isHighlight ? 'board-cell--highlight' : '',
    isLastMove ? 'board-cell--last' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      style={{
        gridColumn: cell.x + 1,
        gridRow: cell.y + 1,
        '--safe-tint': safeTint?.color || '',
        '--safe-accent': safeTint?.accent || '',
        '--gate-tint': innerGate?.color || '',
        '--gate-accent': innerGate?.accent || '',
      }}
      disabled={!targetPiece?.active}
      onClick={() => {
        if (targetPiece?.active) {
          onSelectPiece(targetPiece.id);
        }
      }}
    >
      {cell.label ? <span className="board-cell__marker">{cell.label}</span> : null}
      {isSafe ? <span className="board-cell__mountain">X</span> : null}
      {innerGate ? (
        <span className={`board-cell__lock ${innerGate.locked ? 'board-cell__lock--locked' : 'board-cell__lock--open'}`}>
          {innerGate.locked ? 'L' : 'O'}
        </span>
      ) : null}
      {pieces.length ? (
        <span className="board-cell__stack">
          {visiblePieces.map((piece, index) => (
            <span
              key={piece.id}
              className={`piece piece--${piece.playerKey} ${piece.active ? 'piece--active' : ''} ${
                piece.cutFlash ? 'piece--cut' : ''
              } ${piece.moving ? 'piece--moving' : ''}`}
              style={{
                '--stack-x': `${stackOffsets[index]?.x || 0}px`,
                '--stack-y': `${stackOffsets[index]?.y || 0}px`,
                zIndex: visiblePieces.length - index,
              }}
            >
              {piece.index + 1}
            </span>
          ))}
        </span>
      ) : null}
      {isCenter && homePieces.length ? (
        <span className="board-cell__home">
          {homePieces.map((piece, index) => (
            <span
              key={piece.id}
              className={`piece piece--${piece.playerKey} piece--home`}
              style={{
                '--stack-x': `${(index % 3) * 8}px`,
                '--stack-y': `${Math.floor(index / 3) * 8}px`,
                zIndex: homePieces.length - index,
              }}
            >
              {piece.index + 1}
            </span>
          ))}
        </span>
      ) : null}
    </button>
  );
}
