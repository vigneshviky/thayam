import thayamLogo from '../assets/thayam.webp';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { GAME_MODES, MODE_META } from '../game/constants';
import {
  createRoom,
  getRoomDisplayName,
  setRoomDisplayName,
  setRoomGameMode,
  setRoomPlayerCount,
  setRoomPlayerSetup,
} from '../services/roomService';
import { useAudioControls } from '../ui/AudioProvider';

export default function Home() {
  const navigate = useNavigate();
  const { soundEnabled, musicEnabled, toggleSound, toggleMusic, playUiTap } = useAudioControls();
  const [selectedMode, setSelectedMode] = useState(GAME_MODES.SPRINT);
  const [playerCount, setPlayerCount] = useState(4);
  const [playerSetup, setPlayerSetup] = useState([
    { type: 'human' },
    { type: 'bot' },
    { type: 'bot' },
    { type: 'bot' },
  ]);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [roomName, setRoomName] = useState(() => getRoomDisplayName());

  useEffect(() => {
    document.title = 'Thayam';
  }, []);

  useEffect(() => {
    setPlayerSetup((current) =>
      Array.from({ length: playerCount }, (_, index) =>
        index === 0 ? { type: 'human' } : current[index] || { type: 'bot' },
      ),
    );
  }, [playerCount]);

  const playLink = useMemo(() => {
    const setup = playerSetup
      .slice(0, playerCount)
      .map((player) => player.type)
      .join(',');

    return `/play-now?mode=${selectedMode}&players=${playerCount}&setup=${encodeURIComponent(setup)}`;
  }, [playerCount, playerSetup, selectedMode]);

  function updatePlayerType(index, type) {
    setPlayerSetup((current) =>
      current.map((player, playerIndex) => (playerIndex === index ? { ...player, type } : player)),
    );
  }

  async function handleCreateRoom() {
    const trimmedRoomName = roomName.trim();
    if (!trimmedRoomName) {
      setRoomError('Enter your player name before creating a multiplayer room.');
      return;
    }

    setCreatingRoom(true);
    setRoomError('');

    try {
      setRoomDisplayName(trimmedRoomName);
      setRoomGameMode(selectedMode);
      setRoomPlayerCount(playerCount);
      const setup = playerSetup.slice(0, playerCount).map((player) => player.type);
      setRoomPlayerSetup(setup);
      const room = await createRoom(trimmedRoomName, selectedMode, playerCount, setup);
      navigate(`/room/${room.id}?mode=${selectedMode}&players=${playerCount}&setup=${encodeURIComponent(setup.join(','))}`);
    } catch (error) {
      setRoomError(error.message || 'Unable to create room.');
      setCreatingRoom(false);
    }
  }

  return (
    <main className="hero-page home-screen">
      <section className="hero-card hero-card--modes home-screen__content content-scroll">
        <div className="hero-image">
          <img src={thayamLogo} alt="Thayam" loading="lazy" className="home-screen__hero-image" />
        </div>

        <div className="mode-grid">
          {[MODE_META.sprint, MODE_META.quick, MODE_META.classic].map((mode) => (
            <button
              key={mode.key}
              type="button"
              className={`mode-card ${selectedMode === mode.key ? 'mode-card--active' : ''}`}
              onClick={() => {
                playUiTap();
                setSelectedMode(mode.key);
              }}
            >
              <strong>{mode.label}</strong>
              <span className="mode-card__meta" aria-hidden="true">
                <span className="mode-card__badge">● {mode.piecesPerPlayer}</span>
                <span className="mode-card__badge">✂ {mode.requiresCutToUnlock ? '↺' : '✓'}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="player-count">
          <p className="player-count__label">Players</p>
          <div className="player-count__options">
            {[2, 3, 4].map((count) => (
              <button
                key={count}
                type="button"
                className={`player-count__chip ${playerCount === count ? 'player-count__chip--active' : ''}`}
                onClick={() => {
                  playUiTap();
                  setPlayerCount(count);
                }}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        <div className="player-count player-setup">
          <p className="player-count__label">Player Setup</p>
          <div className="player-setup__list">
            {playerSetup.slice(0, playerCount).map((player, index) => (
              <div key={`setup-${index + 1}`} className="player-setup__row">
                <span className="player-setup__seat">{index === 0 ? 'You' : `P${index + 1}`}</span>
                {index === 0 ? (
                  <span className="player-setup__type player-setup__type--locked">HUMAN</span>
                ) : (
                  <div className="player-setup__toggle">
                    <button
                      type="button"
                      className={`player-setup__chip ${player.type === 'human' ? 'player-setup__chip--active' : ''}`}
                      onClick={() => {
                        playUiTap();
                        updatePlayerType(index, 'human');
                      }}
                    >
                      PLAYER
                    </button>
                    <button
                      type="button"
                      className={`player-setup__chip ${player.type === 'bot' ? 'player-setup__chip--active' : ''}`}
                      onClick={() => {
                        playUiTap();
                        updatePlayerType(index, 'bot');
                      }}
                    >
                      BOT
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="player-count">
          <p className="player-count__label">Your Room Name</p>
          <input
            className="room-name-input"
            type="text"
            maxLength={24}
            value={roomName}
            onChange={(event) => setRoomName(event.target.value)}
            placeholder="Enter your name"
          />
        </div>

        {roomError ? <p className="error-banner home-error-banner">{roomError}</p> : null}

        <div className="hero-actions__toggles">
          <button
            type="button"
            className="status-pill status-pill--icon"
            onClick={() => {
              playUiTap();
              toggleSound();
            }}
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
          >
            {musicEnabled ? '🎵' : '🎼'}
          </button>
        </div>
      </section>

      <div className="hero-actions hero-actions--home-lock bottom-bar">
        <Link className="primary-button primary-button--link hero-play-button" to={playLink} onClick={playUiTap}>
          Play
        </Link>
        <button
          type="button"
          className="secondary-button hero-play-button hero-play-button--secondary"
          onClick={handleCreateRoom}
          disabled={creatingRoom}
        >
          {creatingRoom ? 'Creating...' : 'Room'}
        </button>
      </div>
    </main>
  );
}
