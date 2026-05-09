import { useEffect, useRef, useState } from 'react';
import { useAudioControls } from '../ui/AudioProvider';

const FLASH_VALUES = [1, 2, 3, 4, 5, 6];
const ROD_PATTERNS = {
  1: [1, 0],
  2: [1, 1],
  3: [2, 1],
  4: [2, 2],
  5: [3, 2],
  6: [3, 3],
  12: [0, 0],
};

export default function Dice({ value, onRoll, disabled, isActive, className = '' }) {
  const { playDiceRoll, playUiTap } = useAudioControls();
  const [displayValue, setDisplayValue] = useState(isActive ? value ?? null : null);
  const [isRolling, setIsRolling] = useState(false);
  const lastSettledValue = useRef(value ?? null);

  useEffect(() => {
    if (!isActive) {
      setDisplayValue(null);
      setIsRolling(false);
      lastSettledValue.current = null;
      return undefined;
    }

    if (value == null) {
      setDisplayValue(null);
      lastSettledValue.current = null;
      return undefined;
    }

    if (lastSettledValue.current === value) {
      setDisplayValue(value);
      return undefined;
    }

    setIsRolling(true);

    const interval = setInterval(() => {
      const randomValue = FLASH_VALUES[Math.floor(Math.random() * FLASH_VALUES.length)];
      setDisplayValue(randomValue);
    }, 100);

    const timeout = setTimeout(() => {
      clearInterval(interval);
      setDisplayValue(value);
      setIsRolling(false);
      lastSettledValue.current = value;
    }, 450);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [isActive, value]);

  const handleClick = () => {
    if (!disabled && !isRolling) {
      playUiTap();
      playDiceRoll();
      onRoll();
    }
  };

  return (
    <div className={`dice-inline ${className}`.trim()}>
      <button
        type="button"
        className={`dice-inline__square ${isActive ? 'dice-inline__square--active' : 'dice-inline__square--idle'} ${
          isRolling ? 'dice-inline__square--rolling' : ''
        }`}
        disabled={disabled || isRolling}
        onClick={handleClick}
        aria-label={displayValue != null ? `Dice value ${displayValue}` : 'Dice slot'}
      >
        <span className="dice-inline__bars" aria-hidden="true">
          {(ROD_PATTERNS[displayValue] || [0, 0]).map((dots, index) => (
            <span key={`rod-${index}`} className="dice-inline__rod">
              {Array.from({ length: Math.max(dots, 1) }, (_, dotIndex) => (
                <span
                  key={`dot-${index}-${dotIndex}`}
                  className={`dice-inline__rod-dot ${dots === 0 ? 'dice-inline__rod-dot--blank' : ''}`}
                />
              ))}
            </span>
          ))}
        </span>
        <span className="dice-inline__number">{displayValue ?? ''}</span>
      </button>
    </div>
  );
}
