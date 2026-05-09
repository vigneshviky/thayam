import { supabase, isSupabaseConfigured } from './supabaseClient';

// Rate limiter state (user_id -> last_sent_timestamp)
const lastMessageTime = new Map();

const RATE_LIMIT_MS = 1000; // 1 message per second

/**
 * Send an emoji message to a game room
 * @param {string} roomId - Room ID
 * @param {string} userId - User ID
 * @param {string} emoji - Emoji character
 * @returns {Promise<Object>} Message data or error
 */
export async function sendEmoji(roomId, userId, emoji) {
  if (!isSupabaseConfigured || !supabase) {
    console.warn('Supabase not configured');
    return null;
  }

  // Rate limiting
  const lastTime = lastMessageTime.get(userId) || 0;
  const now = Date.now();
  if (now - lastTime < RATE_LIMIT_MS) {
    throw new Error('Please wait a moment before sending another message');
  }

  try {
    const { data, error } = await supabase
      .from('chat_messages')
      .insert({
        room_id: roomId,
        user_id: userId,
        emoji,
      })
      .select()
      .single();

    if (error) throw error;

    lastMessageTime.set(userId, now);
    return data;
  } catch (error) {
    console.error('Error sending emoji:', error);
    throw error;
  }
}

/**
 * Subscribe to chat messages in a room
 * @param {string} roomId - Room ID
 * @param {Function} onMessage - Callback when new message arrives
 * @returns {Function} Unsubscribe function
 */
export function subscribeToChat(roomId, onMessage) {
  if (!isSupabaseConfigured || !supabase) {
    console.warn('Supabase not configured');
    return () => {};
  }

  const seenMessageIds = new Set();
  const subscribedAt = new Date().toISOString();
  let latestSeenAt = subscribedAt;

  const emitIfNew = (message) => {
    if (!message?.id || seenMessageIds.has(message.id)) {
      return;
    }

    seenMessageIds.add(message.id);
    if (message.created_at && message.created_at > latestSeenAt) {
      latestSeenAt = message.created_at;
    }
    onMessage(message);
  };

  // Subscribe to new messages using Realtime API
  const channel = supabase
    .channel(`chat:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        emitIfNew(payload.new);
      }
    )
    .subscribe();

  const pollId = window.setInterval(() => {
    fetchRecentMessages(roomId, 12, latestSeenAt)
      .then((messages) => {
        (messages || []).forEach(emitIfNew);
      })
      .catch(() => {});
  }, 1000);

  // Return unsubscribe function
  return () => {
    window.clearInterval(pollId);
    supabase.removeChannel(channel);
  };
}

/**
 * Fetch recent chat messages for a room
 * @param {string} roomId - Room ID
 * @param {number} limit - Number of messages to fetch (default 10)
 * @returns {Promise<Array>} Array of messages
 */
export async function fetchRecentMessages(roomId, limit = 10, afterTimestamp = null) {
  if (!isSupabaseConfigured || !supabase) {
    console.warn('Supabase not configured');
    return [];
  }

  try {
    let query = supabase
      .from('chat_messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (afterTimestamp) {
      query = query.gt('created_at', afterTimestamp);
    }

    const { data, error } = await query;

    if (error) throw error;

    return data ? data.reverse() : [];
  } catch (error) {
    console.error('Error fetching messages:', error);
    return [];
  }
}

/**
 * Clear old chat messages (for cleanup)
 * @param {string} roomId - Room ID
 * @param {number} hoursOld - Delete messages older than this many hours
 * @returns {Promise<void>}
 */
export async function clearOldMessages(roomId, hoursOld = 24) {
  if (!isSupabaseConfigured || !supabase) {
    console.warn('Supabase not configured');
    return;
  }

  try {
    const cutoffTime = new Date(Date.now() - hoursOld * 60 * 60 * 1000).toISOString();

    const { error } = await supabase
      .from('chat_messages')
      .delete()
      .eq('room_id', roomId)
      .lt('created_at', cutoffTime);

    if (error) throw error;
  } catch (error) {
    console.error('Error clearing old messages:', error);
  }
}
