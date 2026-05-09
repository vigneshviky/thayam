import { useEffect, useMemo, useState } from 'react';
import Board from './Board';
import Dice from './Dice';
import PlayerPanel from './PlayerPanel';

const ROTATION_BY_PLAYER = {
  player1: 0,
  player2: 180,
  player3: 90,
  player4: 270,
};

const DESKTOP_PERSPECTIVES = {
  player1: { top: 'player2', right: 'player3', bottom: 'player1', left: 'player4' },
  player2: { top: 'player1', right: 'player4', bottom: 'player2', left: 'player3' },
  player3: { top: 'player4', right: 'player1', bottom: 'player3', left: 'player2' },
  player4: { top: 'player3', right: 'player2', bottom: 'player4', left: 'player1' },
};

const DEFAULT_PLAYER_LABELS = {
  player1: 'Red',
  player2: 'Blue',
  player3: 'Green',
  player4: 'Yellow',
};

function getDefaultDesktopSlots(playerCount) {
  if (playerCount === 2) {
    return { top: 'player2', bottom: 'player1' };
  }

  if (playerCount === 3) {
    return { top: 'player2', right: 'player3', bottom: 'player1' };
  }

  return { top: 'player2', right: 'player3', bottom: 'player1', left: 'player4' };
}

function getDefaultMobileSlots(playerCount) {
  if (playerCount === 2) {
    return { 'bottom-left': 'player1', 'bottom-right': 'player2' };
  }

  if (playerCount === 3) {
    return { 'top-right': 'player3', 'bottom-left': 'player1', 'bottom-right': 'player2' };
  }

  return { 'top-left': 'player4', 'top-right': 'player3', 'bottom-left': 'player1', 'bottom-right': 'player2' };
}

function getDisplayLabel(playerKey, label) {
  if (!label) {
    return DEFAULT_PLAYER_LABELS[playerKey] || 'Player';
  }

  if (label.startsWith('Guest ')) {
    return label.replace(/^Guest\s+/, '');
  }

  return label;
}

export default function GameRoom({
  state,
  playerKey,
  isMyTurn,
  validMoves,
  busy,
  onRoll,
  onSelectPiece,
  emojiEvent,
  localMode,
}) {
  const [activeEmojis, setActiveEmojis] = useState({});
  const playerOrder = state.playerOrder || Object.keys(state.players);
  const playerCount = playerOrder.length;
  const perspectivePlayer = !localMode && state.players[playerKey] ? playerKey : 'player1';
  const desktopSlots =
    !localMode && DESKTOP_PERSPECTIVES[perspectivePlayer]
      ? DESKTOP_PERSPECTIVES[perspectivePlayer]
      : getDefaultDesktopSlots(playerCount);
  const mobileSlots = getDefaultMobileSlots(playerCount);
  const boardRotation = !localMode ? ROTATION_BY_PLAYER[perspectivePlayer] || 0 : 0;
  const currentPlayer = state.players[state.currentTurn];
  const turnName = currentPlayer ? getDisplayLabel(state.currentTurn, currentPlayer.label) : 'Opponent';
  const turnText = isMyTurn ? 'Your turn' : `${turnName} is playing`;
  const helpText = state.currentRoll
    ? validMoves.length
      ? 'Move a glowing coin.'
      : 'No move on this roll.'
    : 'Roll the dayakattai.';
  const rollDisabled = !isMyTurn || busy || state.status === 'finished' || Boolean(state.currentRoll);
  const displayRoll = state.currentRoll ?? (state.lastRollBlocked ? state.lastRoll : null);

  useEffect(() => {
    if (!emojiEvent?.id) {
      return;
    }

    setActiveEmojis((current) => ({
      ...current,
      [emojiEvent.id]: {
        ...emojiEvent,
        phase: 'burst',
      },
    }));

    const shrinkTimeoutId = window.setTimeout(() => {
      setActiveEmojis((current) => {
        if (!current[emojiEvent.id]) {
          return current;
        }

        return {
          ...current,
          [emojiEvent.id]: {
            ...current[emojiEvent.id],
            phase: 'shrink',
          },
        };
      });
    }, 3000);

    const timeoutId = window.setTimeout(() => {
      setActiveEmojis((current) => {
        const next = { ...current };
        delete next[emojiEvent.id];
        return next;
      });
    }, 4000);

    return () => {
      window.clearTimeout(shrinkTimeoutId);
      window.clearTimeout(timeoutId);
    };
  }, [emojiEvent]);

  const cutMessage = useMemo(() => {
    if (!state.lastMove?.cut || !state.lastMove?.victims?.length) {
      return '';
    }

    const attacker = state.players[state.lastMove.playerKey]?.label || 'Player';
    const victimNames = Array.from(
      new Set(
        state.lastMove.victims
          .map((pieceId) => pieceId.split('-piece-')[0])
          .map((victimKey) => state.players[victimKey]?.label || victimKey),
      ),
    );

    return `${attacker} cut ${victimNames.join(', ')}`;
  }, [state.lastMove, state.players]);

  const winnerMessage = state.winner ? `${state.players[state.winner]?.label || 'Player'} wins the game` : '';
  const statusNote = winnerMessage || cutMessage || helpText;
  const activeMobileSlot = Object.entries(mobileSlots).find(([, key]) => key === state.currentTurn)?.[0] || 'bottom-left';

  return (
    <div className="game-room game-room--traditional">
      <section className="game-room__mobile">
        <section
          className={`mobile-stage ${
            playerCount === 2 ? 'mobile-stage--duel' : playerCount === 3 ? 'mobile-stage--trio' : 'mobile-stage--quad'
          } ${!localMode ? 'mobile-stage--multiplayer' : ''}`}
        >
          <div className="mobile-stage__status">
            <p className="mobile-stage__turn">{turnText}</p>
            <p className="mobile-stage__hint">{statusNote}</p>
          </div>

          {Object.entries(mobileSlots).map(([slot, key]) => {
            const player = state.players[key];
            if (!player) {
              return null;
            }

            const yardPieces = player.pieces.filter((piece) => piece.stage === 'yard');
            const isActive = state.currentTurn === key;
            const isSelf = playerKey === key;
            const pathUnlocked = state.mode === 'classic' ? player.hasCut : true;
            const emojiForPlayer = Object.values(activeEmojis).find(
              (item) => item.playerKey === key || item.user_id === player.userId,
            );
            const displayLabel = getDisplayLabel(key, player.label);

            return (
              <section
                key={slot}
                className={`mobile-home mobile-home--${slot} ${isActive ? 'mobile-home--active' : ''} ${
                  pathUnlocked ? 'mobile-home--cut-ready' : 'mobile-home--cut-locked'
                } ${isSelf ? 'mobile-home--self' : ''}`}
              >
                <div className="mobile-home__head">
                  <div className="mobile-home__house" style={{ '--home-accent': player.color }} />
                  <div className="mobile-home__meta">
                    <h3>
                      {displayLabel}
                      {isSelf ? ' (You)' : ''}
                    </h3>
                    <p>{state.mode === 'classic' ? (pathUnlocked ? 'Inner open' : 'Cut needed') : 'Path open'}</p>
                  </div>
                  {emojiForPlayer ? (
                    <span className={`mobile-home__emoji mobile-home__emoji--${emojiForPlayer.phase || 'burst'}`}>
                      <span className="mobile-home__emoji-burst mobile-home__emoji-burst--one" />
                      <span className="mobile-home__emoji-burst mobile-home__emoji-burst--two" />
                      <span className="mobile-home__emoji-burst mobile-home__emoji-burst--three" />
                      <span className="mobile-home__emoji-burst mobile-home__emoji-burst--four" />
                      <span className="mobile-home__emoji-core">{emojiForPlayer.emoji}</span>
                    </span>
                  ) : null}
                </div>

                <div className={`mobile-home__coins mobile-home__coins--${slot}`}>
                  {yardPieces.map((piece) => {
                    const isPlayable = validMoves.includes(piece.id) && isActive;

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
              </section>
            );
          })}

          <section className="game-room__board game-room__board--mobile">
            <div className="board-wrapper">
              <Board
                state={state}
                validMoves={validMoves}
                onSelectPiece={onSelectPiece}
                playerKey={playerKey}
                rotation={boardRotation}
              />
            </div>
          </section>

          <div className={`mobile-stage__active-dice mobile-stage__active-dice--${activeMobileSlot}`}>
            <Dice
              value={displayRoll}
              onRoll={onRoll}
              disabled={rollDisabled}
              isActive={Boolean(state.currentTurn) && !state.winner}
              className="dice-inline--floating"
            />
          </div>
        </section>
      </section>

      <section className="game-room__desktop">
        <section className="game-room__stage">
          {Object.entries(desktopSlots).map(([slot, key]) =>
            state.players[key] ? (
              <PlayerPanel
                key={key}
                slot={slot}
                player={state.players[key]}
                mode={state.mode}
                isActive={state.currentTurn === key}
                isSelf={playerKey === key}
                isWinner={state.winner === key}
                layout="full"
                validMoves={state.currentTurn === key ? validMoves : []}
                onSelectPiece={onSelectPiece}
                diceValue={displayRoll}
                onRoll={onRoll}
                rollDisabled={rollDisabled}
              />
            ) : (
              <div key={slot} className={`game-room__empty game-room__empty--${slot}`} />
            ),
          )}

          <section className="game-room__board">
            <div className="game-room__turn-strip">
              <div>
                <p className="game-room__turn">{turnText}</p>
                <p className="game-room__hint">{helpText}</p>
              </div>
            </div>
            <div className="board-wrapper">
              <Board
                state={state}
                validMoves={validMoves}
                onSelectPiece={onSelectPiece}
                playerKey={playerKey}
                rotation={boardRotation}
              />
            </div>
            {winnerMessage ? (
              <div className="game-room__cut-banner game-room__cut-banner--winner">{winnerMessage}</div>
            ) : cutMessage ? (
              <div className="game-room__cut-banner">{cutMessage}</div>
            ) : null}
          </section>
        </section>
      </section>
    </div>
  );
}
