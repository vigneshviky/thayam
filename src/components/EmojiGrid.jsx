import '../styles/emoji-grid.css';

const DEFAULT_EMOJIS = [
  '😀', '😅', '😂', '😎', '🤔',
  '😡', '👍', '👎', '👏', '🙌',
  '🎯', '🔥', '💯', '😭', '😴',
  '🤝', '🏆', '😜', '😇', '🤯',
];

const QUICK_TEXTS = ['Wow!', 'I will cut!', 'Wait!', 'Please', 'Nice move', 'Oops', 'Lucky', 'Close!', 'Super', 'Good game'];

export default function EmojiGrid({ onEmojiSelect, isLoading = false }) {
  return (
    <div className="emoji-grid">
      <div className="emoji-grid__emojis">
        {DEFAULT_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            className="emoji-grid__button"
            onClick={() => onEmojiSelect(emoji)}
            disabled={isLoading}
            title={emoji}
            type="button"
            aria-label={`Select ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>
      <div className="emoji-grid__texts">
        {QUICK_TEXTS.map((text) => (
          <button
            key={text}
            className="emoji-grid__text"
            onClick={() => onEmojiSelect(text)}
            disabled={isLoading}
            type="button"
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
