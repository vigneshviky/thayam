import { ONLINE_STATES } from '../game/constants';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const STORAGE_KEYS = {
  users: 'thayam-users',
  friends: 'thayam-friends',
  session: 'thayam-local-session',
};

function normalizeUsername(username) {
  return username.trim().toLowerCase();
}

function readCollection(key) {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    return JSON.parse(window.localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

function writeCollection(key, value) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}

function ensureLocalUser(sessionUser, email) {
  const users = readCollection(STORAGE_KEYS.users);
  const found = users.find((user) => user.id === sessionUser.id);

  if (found) {
    return found;
  }

  const username = sessionUser.username || email.split('@')[0];
  const nextUser = {
    id: sessionUser.id,
    email,
    username,
    status: ONLINE_STATES[Math.floor(Math.random() * ONLINE_STATES.length)],
  };
  writeCollection(STORAGE_KEYS.users, [nextUser, ...users]);
  return nextUser;
}

export async function signInWithEmail({ email, password, username }) {
  if (!isSupabaseConfigured) {
    const users = readCollection(STORAGE_KEYS.users);
    const existing = users.find((user) => user.email === email);
    const localUser = existing || {
      id: crypto.randomUUID(),
      email,
      username: username || email.split('@')[0],
    };

    const ensured = ensureLocalUser(localUser, email);
    window.localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(ensured));
    return { user: ensured, session: { user: ensured, access_token: 'local-dev' } };
  }

  let { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error && error.message.toLowerCase().includes('invalid login credentials')) {
    const signedUp = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username || email.split('@')[0],
        },
      },
    });

    data = signedUp.data;
    error = signedUp.error;
  }

  if (error) {
    throw error;
  }

  await ensureUserProfile({
    id: data.user.id,
    username: username || data.user.user_metadata?.username || email.split('@')[0],
  });

  return data;
}

export async function signOut() {
  if (!isSupabaseConfigured) {
    window.localStorage.removeItem(STORAGE_KEYS.session);
    return;
  }

  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

export async function getSession() {
  if (!isSupabaseConfigured) {
    const raw = window.localStorage.getItem(STORAGE_KEYS.session);
    if (!raw) {
      return { session: null };
    }

    const user = JSON.parse(raw);
    return { session: { user } };
  }

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  return data;
}

export function onAuthChange(callback) {
  if (!isSupabaseConfigured) {
    const handler = () => {
      const raw = window.localStorage.getItem(STORAGE_KEYS.session);
      callback(raw ? { session: { user: JSON.parse(raw) } } : { session: null });
    };
    window.addEventListener('storage', handler);

    return {
      data: {
        subscription: {
          unsubscribe: () => window.removeEventListener('storage', handler),
        },
      },
    };
  }

  return supabase.auth.onAuthStateChange((_event, session) => callback({ session }));
}

export async function ensureUserProfile({ id, username, normalize = true }) {
  if (!id) {
    return null;
  }

  const safeUsername = normalize ? normalizeUsername(username || '') : (username || '').trim();

  if (!isSupabaseConfigured) {
    const users = readCollection(STORAGE_KEYS.users);
    const existing = users.find((user) => user.id === id);

    if (existing) {
      return existing;
    }

    const next = {
      id,
      username: safeUsername,
      status: ONLINE_STATES[Math.floor(Math.random() * ONLINE_STATES.length)],
    };
    writeCollection(STORAGE_KEYS.users, [next, ...users]);
    return next;
  }

  const { data, error } = await supabase
    .from('users')
    .upsert({ id, username: safeUsername }, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function getUserProfile(userId) {
  if (!userId) {
    return null;
  }

  if (!isSupabaseConfigured) {
    return readCollection(STORAGE_KEYS.users).find((user) => user.id === userId) || null;
  }

  const { data, error } = await supabase.from('users').select('*').eq('id', userId).single();

  if (error) {
    throw error;
  }

  return data;
}

export async function addFriendByUsername(userId, username) {
  if (!username.trim()) {
    throw new Error('Username is required.');
  }

  const normalizedUsername = normalizeUsername(username);

  if (!isSupabaseConfigured) {
    const users = readCollection(STORAGE_KEYS.users);
    const friend = users.find((entry) => normalizeUsername(entry.username) === normalizedUsername);

    if (!friend) {
      throw new Error('No user found with that username.');
    }

    if (friend.id === userId) {
      throw new Error('You cannot add yourself as a friend.');
    }

    const friends = readCollection(STORAGE_KEYS.friends);
    const exists = friends.find(
      (entry) => entry.user_id === userId && entry.friend_id === friend.id,
    );

    if (exists) {
      return exists;
    }

    const relation = {
      id: crypto.randomUUID(),
      user_id: userId,
      friend_id: friend.id,
    };
    const inverse = {
      id: crypto.randomUUID(),
      user_id: friend.id,
      friend_id: userId,
    };
    writeCollection(STORAGE_KEYS.friends, [relation, inverse, ...friends]);
    return relation;
  }

  const { data: friend, error: friendError } = await supabase
    .from('users')
    .select('*')
    .ilike('username', normalizedUsername)
    .single();

  if (friendError) {
    throw friendError;
  }

  if (friend.id === userId) {
    throw new Error('You cannot add yourself as a friend.');
  }

  const { data, error } = await supabase
    .from('friends')
    .insert([
      { user_id: userId, friend_id: friend.id },
      { user_id: friend.id, friend_id: userId },
    ])
    .select();

  if (error) {
    if (error.code === '23505') {
      return { user_id: userId, friend_id: friend.id };
    }
    throw error;
  }

  return data[0];
}

export async function removeFriend(userId, friendId) {
  if (!isSupabaseConfigured) {
    const nextFriends = readCollection(STORAGE_KEYS.friends).filter(
      (entry) =>
        !(entry.user_id === userId && entry.friend_id === friendId) &&
        !(entry.user_id === friendId && entry.friend_id === userId),
    );
    writeCollection(STORAGE_KEYS.friends, nextFriends);
    return true;
  }

  const { error } = await supabase
    .from('friends')
    .delete()
    .or(
      `and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`,
    );

  if (error) {
    throw error;
  }

  return true;
}

export async function listFriends(userId) {
  if (!userId) {
    return [];
  }

  if (!isSupabaseConfigured) {
    const friends = readCollection(STORAGE_KEYS.friends).filter((entry) => entry.user_id === userId);
    const users = readCollection(STORAGE_KEYS.users);
    return friends
      .map((entry) => users.find((user) => user.id === entry.friend_id))
      .filter(Boolean)
      .map((user) => ({
        ...user,
        presence: user.status || 'online',
      }));
  }

  const { data, error } = await supabase
    .from('friends')
    .select('friend_id')
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  const friendIds = (data || []).map((entry) => entry.friend_id);

  if (!friendIds.length) {
    return [];
  }

  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('id, username')
    .in('id', friendIds);

  if (usersError) {
    throw usersError;
  }

  return (users || []).map((entry, index) => ({
    id: entry.id,
    username: entry.username,
    presence: ONLINE_STATES[index % ONLINE_STATES.length],
  }));
}
