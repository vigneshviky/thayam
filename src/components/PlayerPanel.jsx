import Dice from './Dice';

const DEFAULT_PLAYER_LABELS = {
  player1: 'Red',
  player2: 'Blue',
  player3: 'Green',
  player4: 'Yellow',
};

function getDisplayLabel(player) {
  if (!player?.label) {
    return DEFAULT_PLAYER_LABELS[player?.key] || 'Player';
  }

  if (player.label.startsWith('Guest ')) {
    return player.label.replace(/^Guest\s+/, '');
  }

  return player.label;
}

export default function PlayerPanel({
  player,
  mode = 'classic',
  isActive,
  isSelf,
  isWinner,
  slot,
  layout = 'full',
  validMoves = [],
  onSelectPiece,
  diceValue = null,
  onRoll,
  rollDisabled = true,
}) {
  const homeCount = player.pieces.filter((piece) => piece.stage === 'home').length;
  const inPlayCount = player.pieces.filter((piece) => piece.stage !== 'yard' && piece.stage !== 'home').length;
  const yardPieces = player.pieces.filter((piece) => piece.stage === 'yard');
  const compact = layout === 'compact';
  const pathUnlocked = mode === 'classic' ? player.hasCut : true;
  const displayLabel = getDisplayLabel(player);

  return (
    <article
      className={`player-panel player-panel--${slot} player-panel--${layout} ${isActive ? 'player-panel--active' : ''} ${
        pathUnlocked ? 'player-panel--cut-ready' : 'player-panel--cut-locked'
      }`}
    >
      <div className="player-panel__home" style={{ '--home-accent': player.color }} />
      <div className="player-panel__main">
        <div className="player-panel__head">
          <div className="player-swatch" style={{ '--swatch': player.color }} />
          <div>
            <h3>
              {displayLabel}
              {isSelf ? ' (You)' : ''}
            </h3>
            <p>{isWinner ? 'Reached the center with all pieces' : `${homeCount}/6 pieces at center`}</p>
          </div>
        </div>
        <div className="player-panel__stats">
          <span className={`player-panel__cut ${pathUnlocked ? 'player-panel__cut--ready' : ''}`}>
            {mode === 'classic' ? (pathUnlocked ? 'Cut made' : 'Cut needed') : 'Path open'}
          </span>
          <span>{compact ? `${homeCount} home` : `${inPlayCount} in play`}</span>
        </div>
      </div>
      <div className={`coin-tray coin-tray--${slot}`}>
        {yardPieces.map((piece) => {
          const isPlayable = validMoves.includes(piece.id);

          return (
            <button
              key={piece.id}
              type="button"
              className={`tray-coin piece piece--${player.key} ${isPlayable ? 'piece--active' : ''}`}
              disabled={!isPlayable}
              onClick={() => onSelectPiece(piece.id)}
            >
              {(piece.number ?? piece.index) + 1}
            </button>
          );
        })}
      </div>

      {isActive ? (
        <div className="player-panel__dice-slot">
          <Dice
            value={diceValue}
            onRoll={onRoll}
            disabled={rollDisabled}
            isActive={isActive}
            className="dice-inline--panel"
          />
        </div>
      ) : null}
    </article>
  );
}
