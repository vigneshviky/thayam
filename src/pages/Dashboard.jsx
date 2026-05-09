import { useState } from 'react';
import FriendsList from '../components/FriendsList';
import Lobby from '../components/Lobby';

export default function Dashboard({
  profile,
  friends,
  incomingGames,
  activeGames,
  onAddFriend,
  onInvite,
  onRemoveFriend,
  onAcceptInvite,
  onDeclineInvite,
  onLogout,
  error,
  isConfigured,
}) {
  const [addUsername, setAddUsername] = useState('');

  return (
    <main className="dashboard-page">
      <section className="dashboard-hero">
        <div>
          <p className="eyebrow">{isConfigured ? 'Supabase Realtime' : 'Local Realtime Fallback'}</p>
          <h1>Vanakkam, {profile?.username || 'Player'}</h1>
          <p>Create invites, manage friends, and jump back into your live Thayam boards.</p>
        </div>
        <button type="button" className="ghost-button" onClick={onLogout}>
          Sign Out
        </button>
      </section>

      {error ? <p className="error-banner">{error}</p> : null}

      <div className="dashboard-grid">
        <FriendsList
          friends={friends}
          addUsername={addUsername}
          setAddUsername={setAddUsername}
          onAddFriend={async () => {
            await onAddFriend(addUsername);
            setAddUsername('');
          }}
          onInvite={onInvite}
          onRemove={onRemoveFriend}
        />
        <Lobby
          incomingGames={incomingGames}
          activeGames={activeGames}
          onAccept={onAcceptInvite}
          onDecline={onDeclineInvite}
        />
      </div>
    </main>
  );
}
