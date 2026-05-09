import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import {
  createRoom,
  getOrCreateRoomUser,
  getRoomById,
  getRoomDisplayName,
  joinRoom,
  setRoomDisplayName,
  startRoom,
  subscribeToRoom,
  getRoomGameMode,
  getRoomPlayerCount,
  getRoomPlayerSetup,
  setRoomGameMode,
  setRoomPlayerCount,
  setRoomPlayerSetup,
} from '../services/roomService';
import { useAudioControls } from '../ui/AudioProvider';

const SEAT_LABELS = ['Seat 1', 'Seat 2', 'Seat 3', 'Seat 4'];

export default function RoomPage() {
  const { soundEnabled, musicEnabled, toggleSound, toggleMusic, playUiTap } = useAudioControls();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const search = new URLSearchParams(location.search);
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copyState, setCopyState] = useState('Copy Link');
  const [playerName, setPlayerName] = useState(() => getRoomDisplayName());
  const [roomUserId, setRoomUserId] = useState(() => getOrCreateRoomUser());
  const queryMode = search.get('mode') || '';
  const queryPlayers = Number(search.get('players')) || 0;
  const querySetup = (search.get('setup') || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const selectedMode = room?.game_mode || queryMode || getRoomGameMode();
  const selectedPlayerCount = room?.player_count || queryPlayers || getRoomPlayerCount();
  const selectedSetup = querySetup.length ? querySetup : getRoomPlayerSetup();
  const shareLink = typeof window !== 'undefined'
    ? `${window.location.origin}/room/${id}?mode=${selectedMode}&players=${selectedPlayerCount}&setup=${encodeURIComponent(selectedSetup.join(','))}`
    : '';

  useEffect(() => {
    let mounted = true;

    async function loadRoom() {
      if (!id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const trimmedName = getRoomDisplayName().trim();
        if (!trimmedName) {
          setLoading(false);
          return;
        }

        if (queryMode) {
          setRoomGameMode(queryMode);
        }
        if (queryPlayers) {
          setRoomPlayerCount(queryPlayers);
        }
        if (querySetup.length) {
          setRoomPlayerSetup(querySetup);
        }

        await joinRoom(id, trimmedName);
        if (mounted) {
          setRoomUserId(getOrCreateRoomUser());
        }
        const nextRoom = await getRoomById(id);
        if (mounted) {
          setRoom(nextRoom);
        }
      } catch (err) {
        if (mounted) {
          setError(err.message || 'Unable to join room.');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadRoom();

    const unsubscribe = subscribeToRoom(id, (nextRoom) => {
      if (mounted) {
        setRoom(nextRoom);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [id]);

  const canStart = (room?.players?.length || 0) >= 2 && room?.host_id === roomUserId && room?.status !== 'active';
  const canEnterGame = room?.status === 'active';

  async function handleStart() {
    if (!id || !canStart) {
      return;
    }

    setBusy(true);
    setError('');

    try {
      const nextRoom = await startRoom(id, {
        mode: selectedMode,
        playerCount: selectedPlayerCount,
        playerSetup: selectedSetup,
      });
      setRoom((currentRoom) =>
        currentRoom
          ? {
              ...currentRoom,
              ...nextRoom,
            }
          : currentRoom,
      );
      // Pass game settings to the game page via URL params
      const gameMode = selectedMode;
      const playerCount = selectedPlayerCount;
      navigate(`/game/${id}?mode=${gameMode}&players=${playerCount}&setup=${encodeURIComponent(selectedSetup.join(','))}`);
    } catch (err) {
      setError(err.message || 'Unable to start room.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateAnother() {
    setBusy(true);
    setError('');

    try {
      const trimmedName = playerName.trim();
      if (!trimmedName) {
        throw new Error('Enter your player name before creating another room.');
      }

      setRoomDisplayName(trimmedName);
      setRoomPlayerSetup(selectedSetup);
      const nextRoom = await createRoom(trimmedName, selectedMode, selectedPlayerCount, selectedSetup);
      window.location.href = `/room/${nextRoom.id}?mode=${selectedMode}&players=${selectedPlayerCount}&setup=${encodeURIComponent(selectedSetup.join(','))}`;
    } catch (err) {
      setError(err.message || 'Unable to create room.');
      setBusy(false);
    }
  }

  async function handleCopyLink() {
    if (!shareLink) {
      return;
    }

    try {
      await navigator.clipboard.writeText(shareLink);
      setCopyState('Copied');
      window.setTimeout(() => setCopyState('Copy Link'), 1200);
    } catch {
      setCopyState('Copy Failed');
      window.setTimeout(() => setCopyState('Copy Link'), 1200);
    }
  }

  async function handleJoinRoom() {
    const trimmedName = playerName.trim();
    if (!id || !trimmedName) {
      setError('Enter your player name before joining the room.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      setRoomDisplayName(trimmedName);
      await joinRoom(id, trimmedName);
      setRoomUserId(getOrCreateRoomUser());
      const nextRoom = await getRoomById(id);
      setRoom(nextRoom);
    } catch (err) {
      setError(err.message || 'Unable to join room.');
    } finally {
      setBusy(false);
    }
  }

  function handleEnterGame() {
    if (!id) {
      return;
    }

    navigate(`/game/${id}`);
  }

  return (
    <main className="hero-page">
      <section className="hero-card hero-card--modes room-card">
        <div className="room-card__header">
          <div className="room-card__title-block">
            <h1>Room</h1>
            <p className="hero-title-sub">{id || 'Waiting for room id'}</p>
          </div>
          <Link className="ghost-button ghost-button--link" to="/" onClick={playUiTap}>
            Back Home
          </Link>
          <div className="room-card__toggles">
            <button type="button" className="status-pill status-pill--icon" onClick={() => { playUiTap(); toggleSound(); }}>
              {soundEnabled ? '🔊' : '🔇'}
            </button>
            <button type="button" className="status-pill status-pill--icon" onClick={() => { playUiTap(); toggleMusic(); }}>
              {musicEnabled ? '🎵' : '🎼'}
            </button>
          </div>
        </div>

        {error ? <p className="error-banner">{error}</p> : null}

        {loading ? (
          <p className="hint-text">Joining room...</p>
        ) : !room && !getRoomDisplayName().trim() ? (
          <section className="room-panel">
            <div className="room-panel__row room-panel__row--stack">
              <span className="room-panel__label">Your Player Name</span>
              <input
                className="room-name-input"
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(event) => setPlayerName(event.target.value)}
                placeholder="Enter your name"
              />
            </div>
            <button type="button" className="primary-button hero-play-button" onClick={() => { playUiTap(); handleJoinRoom(); }} disabled={busy}>
              Join Room
            </button>
          </section>
        ) : room ? (
          <>
            <section className="room-panel room-panel--compact">
              <div className="room-panel__summary">
                <div className="room-panel__summary-card">
                  <span className="room-panel__summary-icon">●</span>
                  <span className="room-panel__summary-label">Status</span>
                  <span className="status-pill">{room.status}</span>
                </div>
              </div>
              <div className="room-panel__row room-panel__row--stack">
                <span className="room-panel__label">Invite Link</span>
                <div className="room-panel__link-row">
                  <code className="room-panel__link">{shareLink}</code>
                  <button type="button" className="secondary-button room-panel__copy" onClick={() => { playUiTap(); handleCopyLink(); }}>
                    {copyState}
                  </button>
                </div>
              </div>
            </section>

            <section className="room-seats">
              {Array.from({ length: Math.min(4, Math.max(2, selectedPlayerCount)) }, (_, seat) => {
                const seatPlayer = room.players?.find((player) => player.seat === seat);
                const isSelf = seatPlayer?.user_id === roomUserId;
                const seatType = selectedSetup[seat] || 'human';
                const seatLabel = seatPlayer
                  ? `${seatPlayer.display_name || `Player ${seat + 1}`}${isSelf ? ' (You)' : ''}`
                  : seatType === 'bot'
                    ? `Bot ${seat + 1}`
                    : 'Open seat';

                return (
                  <article key={seat} className={`room-seat ${seatPlayer || seatType === 'bot' ? 'room-seat--filled' : ''}`}>
                    <strong>{SEAT_LABELS[seat]}</strong>
                    <span>{seatLabel}</span>
                  </article>
                );
              })}
            </section>

            <div className="hero-actions hero-actions--stack">
              <button
                type="button"
                className="primary-button hero-play-button"
                onClick={() => {
                  playUiTap();
                  if (room.status === 'active') {
                    handleEnterGame();
                  } else {
                    handleStart();
                  }
                }}
                disabled={busy || (!canStart && !canEnterGame)}
              >
                {room.status === 'active' ? 'Enter Game' : 'Start Game'}
              </button>
              <button type="button" className="secondary-button" onClick={() => { playUiTap(); handleCreateAnother(); }} disabled={busy}>
                Create Another Room
              </button>
            </div>
          </>
        ) : (
          <p className="hint-text">Room not found.</p>
        )}
      </section>
    </main>
  );
}
