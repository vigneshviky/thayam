import { useEffect, useMemo, useState, useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import GameRoom from '../components/GameRoom';
import ChatPanel from '../components/ChatPanel';
import { useGame } from '../hooks/useGame';
import { ensureRoomUser, getOrCreateRoomUser } from '../services/roomService';
import { SAFE_COORD_KEYS, coordKey } from '../game/path';
import { useAudioControls } from '../ui/AudioProvider';

export default function Game({ profile, directMode = false }) {
  const { gameId } = useParams();
  const location = useLocation();
  const search = new URLSearchParams(location.search);
  const resolvedGameId = directMode ? 'local' : gameId;
  const [resolvedProfile, setResolvedProfile] = useState(() => profile || (directMode ? { id: getOrCreateRoomUser() } : null));
  const [emojiEvent, setEmojiEvent] = useState(null);
  const {
    soundEnabled,
    musicEnabled,
    toggleSound,
    toggleMusic,
    playUiTap,
    playCut,
    playSafeLand,
    playHomeReach,
    playVictory,
  } = useAudioControls();
  const [lastSoundKey, setLastSoundKey] = useState('');
  const [winnerSounded, setWinnerSounded] = useState(null);

  const handleEmojiReceived = useCallback((message) => {
    if (!message) {
      return;
    }

    setEmojiEvent({
      ...message,
      id: `${message.user_id}-${message.created_at}`,
    });
  }, []);

  useEffect(() => {
    let active = true;

    if (profile) {
      setResolvedProfile(profile);
      return () => {
        active = false;
      };
    }

    if (directMode) {
      setResolvedProfile({ id: getOrCreateRoomUser() });
      return () => {
        active = false;
      };
    }

    ensureRoomUser()
      .then((userId) => {
        if (active) {
          setResolvedProfile({ id: userId });
        }
      })
      .catch(() => {
        if (active) {
          setResolvedProfile({ id: getOrCreateRoomUser() });
        }
      });

    return () => {
      active = false;
    };
  }, [directMode, profile]);

  const localOptions = useMemo(
    () => ({
      mode: search.get('mode') || 'classic',
      playerCount: Number(search.get('players')) || 4,
      playerSetup: (search.get('setup') || '')
        .split(',')
        .map((type) => type.trim())
        .filter(Boolean),
      rematchKey: search.get('rematch') || '',
    }),
    [location.search],
  );

  const { state, playerKey, isMyTurn, validMoves, loading, busy, error, roll, selectPiece, localMode } =
    useGame(resolvedGameId, resolvedProfile, localOptions);

  const rematchSetup = useMemo(() => {
    if (state?.playerOrder?.length && state.playerTypes) {
      return state.playerOrder.map((key) => state.playerTypes[key] || 'human');
    }

    if (localOptions.playerSetup?.length) {
      return localOptions.playerSetup;
    }

    return Array.from({ length: localOptions.playerCount || 2 }, (_, index) => (index === 0 ? 'human' : 'bot'));
  }, [localOptions.playerCount, localOptions.playerSetup, state?.playerOrder, state?.playerTypes]);

  useEffect(() => {
    const move = state?.lastMove;
    if (!move?.pieceId) {
      return;
    }

    const soundKey = `${move.pieceId}:${move.to?.x ?? 'x'}:${move.to?.y ?? 'y'}:${move.rollValue ?? 'r'}`;
    if (soundKey === lastSoundKey) {
      return;
    }

    setLastSoundKey(soundKey);

    if (move.cut) {
      playCut();
    } else if (move.reachedHome) {
      playHomeReach();
    } else if (state.mode !== 'sprint' && move.to && SAFE_COORD_KEYS.has(coordKey(move.to))) {
      playSafeLand();
    }
  }, [lastSoundKey, playCut, playHomeReach, playSafeLand, state.lastMove, state.mode]);

  useEffect(() => {
    if (!state.winner || winnerSounded === state.winner) {
      return;
    }

    setWinnerSounded(state.winner);
    playVictory();
  }, [playVictory, state.winner, winnerSounded]);

  if (loading || (!directMode && !resolvedProfile?.id)) {
    return (
      <main className="page-state">
        <p>Loading board...</p>
      </main>
    );
  }

  return (
    <main className={`game-page ${state.winner ? 'game-page--winner' : ''}`}>
      <div className="game-page__topbar">
        <Link className="ghost-button ghost-button--link" to={directMode ? '/' : '/dashboard'}>
          Home
        </Link>
        <div className="game-page__badges">
          <button
            type="button"
            className="status-pill status-pill--icon"
            onClick={() => {
              playUiTap();
              toggleSound();
            }}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          >
            {soundEnabled ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            className="status-pill status-pill--icon"
            onClick={() => {
              playUiTap();
              toggleMusic();
            }}
            aria-label={musicEnabled ? 'Mute music' : 'Unmute music'}
          >
            {musicEnabled ? '🎵' : '🎼'}
          </button>
          <div className="status-pill">{state.modeLabel || 'Classic'}</div>
          <div className="status-pill">{state.status}</div>
        </div>
      </div>

      {error ? <p className="error-banner">{error}</p> : null}

      <GameRoom
        state={state}
        playerKey={playerKey}
        isMyTurn={isMyTurn}
        validMoves={validMoves}
        busy={busy}
        onRoll={roll}
        onSelectPiece={selectPiece}
        emojiEvent={emojiEvent}
        localMode={localMode}
      />

      {state.winner ? (
        <div className="game-page__winner-modal-backdrop">
          <div className="game-page__winner-modal">
            <div className="game-page__winner-icon" aria-hidden="true">🏆</div>
            <div className="game-page__winner-title">{state.players[state.winner]?.label || 'Player'} Wins</div>
            <div className="game-page__winner-actions">
              <Link
                className="secondary-button secondary-button--link"
                onClick={playUiTap}
                to={`/play-now?mode=${state.mode || localOptions.mode}&players=${state.playerCount || localOptions.playerCount}&setup=${encodeURIComponent(rematchSetup.join(','))}&rematch=${Date.now()}`}
              >
                Re-Match
              </Link>
              <Link className="ghost-button ghost-button--link" to="/" onClick={playUiTap}>
                Home
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {!localMode && resolvedProfile?.id && resolvedGameId ? (
        <ChatPanel roomId={resolvedGameId} userId={resolvedProfile.id} onEmojiReceived={handleEmojiReceived} />
      ) : null}
    </main>
  );
}
