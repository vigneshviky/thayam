import React, { useState, useEffect, useRef } from 'react';
import { sendEmoji, subscribeToChat } from '../services/chatService';
import EmojiGrid from './EmojiGrid';
import { useAudioControls } from '../ui/AudioProvider';
import '../styles/chat-panel.css';

/**
 * ChatPanel - In-game emoji chat component
 * Floating button in bottom-right, opens compact overlay
 * Also emits emojis to parent component for display
 */
export default function ChatPanel({ roomId, userId, onEmojiReceived }) {
  const { playUiTap } = useAudioControls();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const autoHideTimeoutRef = useRef(null);

  // Subscribe to chat messages
  useEffect(() => {
    if (!roomId || !userId) return;

    const unsubscribe = subscribeToChat(roomId, (newMessage) => {
      if (newMessage?.user_id === userId) {
        return;
      }
      if (onEmojiReceived) {
        onEmojiReceived(newMessage);
      }
    });

    return () => unsubscribe();
  }, [roomId, userId, onEmojiReceived]);

  // Auto-hide chat after 5 seconds of inactivity
  useEffect(() => {
    if (!isOpen) return;

    if (autoHideTimeoutRef.current) {
      clearTimeout(autoHideTimeoutRef.current);
    }

    autoHideTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 5000);

    return () => {
      if (autoHideTimeoutRef.current) {
        clearTimeout(autoHideTimeoutRef.current);
      }
    };
  }, [isOpen]);

  const handleEmojiSelect = async (emoji) => {
    setError(null);
    setIsLoading(true);
    setIsOpen(false);
    playUiTap();

    onEmojiReceived?.({
      id: `optimistic-${userId}-${Date.now()}`,
      room_id: roomId,
      user_id: userId,
      emoji,
      created_at: new Date().toISOString(),
    });

    try {
      await sendEmoji(roomId, userId, emoji);
      setIsLoading(false);
    } catch (err) {
      setError(err.message || 'Failed to send message');
      setIsOpen(true);
      setIsLoading(false);
    }
  };

  const toggleChat = () => {
    playUiTap();
    setIsOpen(!isOpen);
    setError(null);
  };

  return (
    <div className="chat-panel">
      {/* Floating toggle button */}
      <button
        className={`chat-panel__toggle ${isOpen ? 'chat-panel__toggle--active' : ''}`}
        onClick={toggleChat}
        title="Open emoji chat"
        aria-label="Open emoji chat"
        type="button"
      >
        💬
      </button>

      {/* Chat overlay */}
      {isOpen && (
        <div className="chat-panel__overlay">
          {error && <div className="chat-panel__error">{error}</div>}

          <EmojiGrid onEmojiSelect={handleEmojiSelect} isLoading={isLoading} />
        </div>
      )}
    </div>
  );
}
