import React, { useState, useEffect } from 'react';
import '../styles/emoji-display.css';

/**
 * EmojiDisplay - Shows floating emoji over player with animation
 */
export default function EmojiDisplay({ emoji, playerName, onComplete }) {
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // Auto-hide after 3 seconds
    const timer = setTimeout(() => {
      setIsExiting(true);
      // Let animation complete (0.5s) then call onComplete
      const exitTimer = setTimeout(() => {
        onComplete();
      }, 500);
      return () => clearTimeout(exitTimer);
    }, 3000);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className={`emoji-display ${isExiting ? 'emoji-display--exit' : 'emoji-display--enter'}`}>
      <div className="emoji-display__bubble">
        {emoji}
      </div>
      <p className="emoji-display__label">{playerName}</p>
    </div>
  );
}
