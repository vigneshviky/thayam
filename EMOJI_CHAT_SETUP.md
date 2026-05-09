# Emoji Chat Setup Guide

## Files Created

✅ **Backend/Database:**
- `supabase/add_chat_table.sql` - SQL migration for chat_messages table

✅ **Services:**
- `src/services/chatService.js` - Chat API functions (sendEmoji, subscribeToChat, fetchRecentMessages)

✅ **Components:**
- `src/components/ChatPanel.jsx` - Main chat overlay component with toggle button
- `src/components/EmojiGrid.jsx` - 4x5 emoji grid selector

✅ **Styles:**
- `src/styles/chat-panel.css` - Chat panel styling (floating button, overlay, messages)
- `src/styles/emoji-grid.css` - Emoji grid button styling

✅ **Integration:**
- `src/pages/Game.jsx` - Added ChatPanel component (only shows in multiplayer mode)

---

## Setup Steps

### 1. Create Database Table
Run the SQL migration in your Supabase console:

```bash
# Option A: Via Supabase Dashboard
- Go to SQL Editor
- Create new query
- Copy contents from: supabase/add_chat_table.sql
- Run the query

# Option B: Via CLI (if configured)
# supabase migration add add_chat_table
# (then copy SQL contents to migrations file)
# supabase db push
```

### 2. Enable Realtime for the Table
In Supabase Dashboard:
- Go to Database → Replication
- Find `chat_messages` table
- Enable realtime publications

### 3. Verify RLS (Row-Level Security)
The SQL migration includes RLS policies. Verify in Supabase:
- Policies section shows read/insert policies for `chat_messages`

---

## Features Implemented

✅ Floating chat button (bottom-right, 💬 emoji)
✅ Toggle to open/close emoji grid
✅ 20 predefined emojis in 4x5 grid
✅ Shows last 10 messages with timestamps
✅ Real-time sync via Supabase
✅ Rate limiting (1 message per second)
✅ Auto-hide after 5 seconds of inactivity
✅ Own messages highlighted differently
✅ Lightweight, non-blocking UI
✅ Mobile responsive

---

## Testing

1. Start multiplayer game
2. Chat button appears in bottom-right (only in multiplayer, not local mode)
3. Click 💬 to open emoji grid
4. Select emoji to send
5. Message appears in chat panel
6. Open game in another browser/tab to see real-time sync
7. Chat auto-closes after 5 seconds

---

## Features Notes

- **Rate Limiting:** 1 message per second per user (client-side)
- **Message Limit:** Shows last 10 messages in UI
- **Auto-hide:** Panel auto-closes 5 seconds after last message
- **Multiplayer Only:** Only appears in online multiplayer games (not local mode)
- **No Game Impact:** Floating position doesn't interfere with game board

---

## Optional: Cleanup Old Messages

To periodically clean up old chat messages (older than 24 hours), add to your cron jobs or call periodically:

```javascript
import { clearOldMessages } from '../services/chatService';

// Clear messages older than 24 hours
await clearOldMessages(roomId, 24);
```

---

## Troubleshooting

### Chat not appearing?
- Check if you're in multiplayer mode (not local game)
- Verify `resolvedGameId` and `userId` are passed correctly

### Messages not syncing?
- Verify Supabase Realtime is enabled for `chat_messages` table
- Check browser console for errors
- Verify RLS policies are enabled

### Rate limiting too aggressive?
- Modify `RATE_LIMIT_MS` in `chatService.js` (currently 1000ms)

---

## Architecture Notes

- **State Management:** Messages stored in ChatPanel component state + Supabase
- **Real-time:** Uses Supabase Realtime (postgres_changes)
- **Styling:** BEM methodology, mobile-responsive CSS
- **Performance:** Limits to 10 visible messages, unsubscribes on unmount
