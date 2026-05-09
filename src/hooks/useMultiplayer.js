import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addFriendByUsername,
  ensureUserProfile,
  getSession,
  getUserProfile,
  listFriends,
  onAuthChange,
  removeFriend,
  signInWithEmail,
  signOut,
} from '../services/friendService';
import {
  acceptGameInvite,
  createGameInvite,
  declineGameInvite,
  listGamesForUser,
} from '../services/gameService';
import { GAME_STATUS } from '../game/constants';
import { isSupabaseConfigured } from '../services/supabaseClient';

const BOOT_TIMEOUT_MS = 4500;

function withTimeout(promise, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      window.setTimeout(() => reject(new Error(message)), BOOT_TIMEOUT_MS);
    }),
  ]);
}

function mapSessionUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    username: user.user_metadata?.username || user.username || user.email?.split('@')[0] || 'player',
  };
}

export function useMultiplayer() {
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [friends, setFriends] = useState([]);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const refreshDashboard = useCallback(async (userId) => {
    if (!userId) {
      setFriends([]);
      setGames([]);
      return;
    }

    const [friendRows, gameRows] = await Promise.all([listFriends(userId), listGamesForUser(userId)]);
    setFriends(friendRows);
    setGames(gameRows);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function boot() {
      setLoading(true);
      setError('');

      try {
        const data = await withTimeout(
          getSession(),
          'Multiplayer services are taking too long to respond. Local play is still available.',
        );
        const currentUser = mapSessionUser(data.session?.user);

        if (!mounted) {
          return;
        }

        setSession(data.session || null);

        if (currentUser) {
          const ensuredProfile = await withTimeout(
            ensureUserProfile({
              id: currentUser.id,
              username: currentUser.username,
            }),
            'Could not finish loading your multiplayer profile. Local play is still available.',
          );
          const currentProfile = ensuredProfile || (await getUserProfile(currentUser.id));
          setProfile(currentProfile || currentUser);
          await refreshDashboard(currentUser.id);
        } else {
          setProfile(null);
        }
      } catch (err) {
        setError(err.message || 'Failed to initialize multiplayer session.');
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    boot();

    const subscription = onAuthChange(async ({ session: nextSession }) => {
      const currentUser = mapSessionUser(nextSession?.user);
      setSession(nextSession || null);

      if (!currentUser) {
        setProfile(null);
        setFriends([]);
        setGames([]);
        return;
      }

      const ensuredProfile = await withTimeout(
        ensureUserProfile({
          id: currentUser.id,
          username: currentUser.username,
        }),
        'Could not refresh your multiplayer profile right now.',
      );
      setProfile(ensuredProfile || currentUser);
      await refreshDashboard(currentUser.id);
    });

    return () => {
      mounted = false;
      subscription.data.subscription.unsubscribe();
    };
  }, [refreshDashboard]);

  const signIn = useCallback(async ({ email, password, username }) => {
    setAuthBusy(true);
    setError('');

    try {
      const data = await signInWithEmail({ email, password, username });
      const currentUser = mapSessionUser(data.user || data.session?.user);
      const ensuredProfile = await ensureUserProfile({
        id: currentUser.id,
        username: currentUser.username,
      });

      setSession(data.session || { user: currentUser });
      setProfile(ensuredProfile || currentUser);
      await refreshDashboard(currentUser.id);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
      throw err;
    } finally {
      setAuthBusy(false);
    }
  }, [navigate, refreshDashboard]);

  const logout = useCallback(async () => {
    await signOut();
    setSession(null);
    setProfile(null);
    setFriends([]);
    setGames([]);
    navigate('/login');
  }, [navigate]);

  const addFriend = useCallback(async (username) => {
    if (!profile?.id) {
      return;
    }

    setError('');
    await addFriendByUsername(profile.id, username);
    await refreshDashboard(profile.id);
  }, [profile?.id, refreshDashboard]);

  const deleteFriend = useCallback(async (friendId) => {
    if (!profile?.id) {
      return;
    }

    setError('');
    await removeFriend(profile.id, friendId);
    await refreshDashboard(profile.id);
  }, [profile?.id, refreshDashboard]);

  const inviteFriend = useCallback(async (friend) => {
    if (!profile?.id) {
      return;
    }

    const game = await createGameInvite({
      player1: profile,
      player2: friend,
    });
    await refreshDashboard(profile.id);
    navigate(`/game/${game.id}`);
  }, [navigate, profile, refreshDashboard]);

  const acceptInvite = useCallback(async (gameId) => {
    await acceptGameInvite(gameId);
    if (profile?.id) {
      await refreshDashboard(profile.id);
    }
    navigate(`/game/${gameId}`);
  }, [navigate, profile?.id, refreshDashboard]);

  const declineInvite = useCallback(async (gameId) => {
    await declineGameInvite(gameId);
    if (profile?.id) {
      await refreshDashboard(profile.id);
    }
  }, [profile?.id, refreshDashboard]);

  const incomingGames = useMemo(
    () => games.filter((game) => game.player2_id === profile?.id && game.status === GAME_STATUS.WAITING),
    [games, profile?.id],
  );

  const activeGames = useMemo(() => games.filter((game) => game.status !== GAME_STATUS.WAITING), [games]);

  return {
    session,
    profile,
    friends,
    games,
    incomingGames,
    activeGames,
    loading,
    error,
    authBusy,
    isConfigured: isSupabaseConfigured,
    signIn,
    logout,
    addFriend,
    deleteFriend,
    inviteFriend,
    acceptInvite,
    declineInvite,
    refreshDashboard: () => refreshDashboard(profile?.id),
  };
}
