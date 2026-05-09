import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const STORAGE_KEYS = {
  sound: 'thayam-sound-enabled',
  music: 'thayam-music-enabled',
};

const AudioContextState = createContext({
  soundEnabled: true,
  musicEnabled: true,
  toggleSound: () => {},
  toggleMusic: () => {},
  playUiTap: () => {},
  playDiceRoll: () => {},
  playCoinMove: () => {},
  playSafeLand: () => {},
  playCut: () => {},
  playHomeReach: () => {},
  playVictory: () => {},
});

function getStoredFlag(key, fallback = true) {
  if (typeof window === 'undefined') {
    return fallback;
  }

  const value = window.localStorage.getItem(key);
  return value == null ? fallback : value === 'true';
}

export function AudioProvider({ children }) {
  const audioCtxRef = useRef(null);
  const musicTimerRef = useRef(null);
  const musicStepRef = useRef(0);
  const [soundEnabled, setSoundEnabled] = useState(() => getStoredFlag(STORAGE_KEYS.sound, true));
  const [musicEnabled, setMusicEnabled] = useState(() => getStoredFlag(STORAGE_KEYS.music, true));

  const ensureContext = useCallback(async () => {
    if (typeof window === 'undefined') {
      return null;
    }

    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) {
      return null;
    }

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtor();
    }

    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }

    return audioCtxRef.current;
  }, []);

  const playTone = useCallback(async ({ frequency, duration = 0.14, type = 'sine', gain = 0.04, when = 0 }) => {
    const ctx = await ensureContext();
    if (!ctx) {
      return;
    }

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime + when);
    gainNode.gain.setValueAtTime(0.0001, ctx.currentTime + when);
    gainNode.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + when + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + duration);
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    oscillator.start(ctx.currentTime + when);
    oscillator.stop(ctx.currentTime + when + duration + 0.02);
  }, [ensureContext]);

  const stopMusicLoop = useCallback(() => {
    if (musicTimerRef.current) {
      window.clearTimeout(musicTimerRef.current);
      musicTimerRef.current = null;
    }
  }, []);

  const scheduleMusic = useCallback(async () => {
    stopMusicLoop();
    if (!musicEnabled) {
      return;
    }

    const melody = [
      { frequency: 392.0, duration: 0.22 },
      { frequency: 523.25, duration: 0.18 },
      { frequency: 659.25, duration: 0.22 },
      { frequency: 587.33, duration: 0.18 },
      { frequency: 523.25, duration: 0.2 },
      { frequency: 698.46, duration: 0.2 },
      { frequency: 659.25, duration: 0.18 },
      { frequency: 523.25, duration: 0.24 },
    ];

    const note = melody[musicStepRef.current % melody.length];
    musicStepRef.current += 1;
    await playTone({
      frequency: note.frequency,
      duration: note.duration,
      gain: 0.0161,
      type: 'triangle',
    });

    musicTimerRef.current = window.setTimeout(scheduleMusic, note.duration * 1000 + 150);
  }, [musicEnabled, playTone, stopMusicLoop]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.setItem(STORAGE_KEYS.sound, String(soundEnabled));
  }, [soundEnabled]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.setItem(STORAGE_KEYS.music, String(musicEnabled));
    if (musicEnabled) {
      scheduleMusic().catch(() => {});
    } else {
      stopMusicLoop();
    }

    return () => {
      stopMusicLoop();
    };
  }, [musicEnabled, scheduleMusic, stopMusicLoop]);

  const playUiTap = useCallback(() => {
    if (!soundEnabled) {
      return;
    }

    playTone({ frequency: 560, duration: 0.08, gain: 0.036, type: 'triangle' }).catch(() => {});
  }, [playTone, soundEnabled]);

  const playDiceRoll = useCallback(() => {
    if (!soundEnabled) {
      return;
    }

    playTone({ frequency: 340, duration: 0.08, gain: 0.036, type: 'square' }).catch(() => {});
    playTone({ frequency: 470, duration: 0.09, gain: 0.03, type: 'triangle', when: 0.06 }).catch(() => {});
  }, [playTone, soundEnabled]);

  const playCoinMove = useCallback(() => {
    if (!soundEnabled) {
      return;
    }

    playTone({ frequency: 680, duration: 0.06, gain: 0.034, type: 'triangle' }).catch(() => {});
  }, [playTone, soundEnabled]);

  const playSafeLand = useCallback(() => {
    if (!soundEnabled) {
      return;
    }

    playTone({ frequency: 590, duration: 0.09, gain: 0.024, type: 'sine' }).catch(() => {});
    playTone({ frequency: 780, duration: 0.12, gain: 0.02, type: 'triangle', when: 0.05 }).catch(() => {});
  }, [playTone, soundEnabled]);

  const playCut = useCallback(() => {
    if (!soundEnabled) {
      return;
    }

    playTone({ frequency: 320, duration: 0.08, gain: 0.036, type: 'square' }).catch(() => {});
    playTone({ frequency: 560, duration: 0.12, gain: 0.034, type: 'sawtooth', when: 0.05 }).catch(() => {});
  }, [playTone, soundEnabled]);

  const playHomeReach = useCallback(() => {
    if (!soundEnabled) {
      return;
    }

    playTone({ frequency: 523.25, duration: 0.08, gain: 0.03, type: 'triangle' }).catch(() => {});
    playTone({ frequency: 698.46, duration: 0.12, gain: 0.026, type: 'triangle', when: 0.06 }).catch(() => {});
  }, [playTone, soundEnabled]);

  const playVictory = useCallback(() => {
    if (!soundEnabled) {
      return;
    }

    playTone({ frequency: 392, duration: 0.14, gain: 0.036, type: 'triangle' }).catch(() => {});
    playTone({ frequency: 523.25, duration: 0.18, gain: 0.034, type: 'triangle', when: 0.1 }).catch(() => {});
    playTone({ frequency: 783.99, duration: 0.24, gain: 0.038, type: 'triangle', when: 0.22 }).catch(() => {});
  }, [playTone, soundEnabled]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((current) => !current);
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicEnabled((current) => !current);
  }, []);

  const value = useMemo(
    () => ({
      soundEnabled,
      musicEnabled,
      toggleSound,
      toggleMusic,
      playUiTap,
      playDiceRoll,
      playCoinMove,
      playSafeLand,
      playCut,
      playHomeReach,
      playVictory,
    }),
    [musicEnabled, playCoinMove, playCut, playDiceRoll, playHomeReach, playSafeLand, playUiTap, playVictory, soundEnabled, toggleMusic, toggleSound],
  );

  return <AudioContextState.Provider value={value}>{children}</AudioContextState.Provider>;
}

export function useAudioControls() {
  return useContext(AudioContextState);
}
