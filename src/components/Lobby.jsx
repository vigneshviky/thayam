import { Link } from 'react-router-dom';

export default function Lobby({ incomingGames, activeGames, onAccept, onDecline }) {
  return (
    <section className="panel">
      <div className="panel__header">
        <div>
          <h2>Lobby</h2>
          <p>Incoming invitations, active boards, and ready-to-join matches.</p>
        </div>
      </div>

      <div className="lobby-columns">
        <div>
          <h3>Invites</h3>
          {incomingGames.length ? (
            incomingGames.map((game) => (
              <article key={game.id} className="lobby-card">
                <div>
                  <strong>Match from friend</strong>
                  <p>Waiting for your response</p>
                </div>
                <div className="friend-card__actions">
                  <button type="button" className="primary-button" onClick={() => onAccept(game.id)}>
                    Accept
                  </button>
                  <button type="button" className="ghost-button" onClick={() => onDecline(game.id)}>
                    Decline
                  </button>
                </div>
              </article>
            ))
          ) : (
            <p className="empty-state">No pending invites.</p>
          )}
        </div>

        <div>
          <h3>Games</h3>
          {activeGames.length ? (
            activeGames.map((game) => (
              <article key={game.id} className="lobby-card">
                <div>
                  <strong>{game.status === 'finished' ? 'Finished match' : 'Live match'}</strong>
                  <p>Turn: {game.current_turn}</p>
                </div>
                <Link className="secondary-button secondary-button--link" to={`/game/${game.id}`}>
                  Open
                </Link>
              </article>
            ))
          ) : (
            <p className="empty-state">No active games yet. Invite a friend to begin.</p>
          )}
        </div>
      </div>
    </section>
  );
}
