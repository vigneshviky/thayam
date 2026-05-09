export default function FriendsList({
  friends,
  addUsername,
  setAddUsername,
  onAddFriend,
  onInvite,
  onRemove,
}) {
  return (
    <section className="panel">
      <div className="panel__header">
        <div>
          <h2>Friends</h2>
          <p>Search by username and invite directly into a Thayam match.</p>
        </div>
      </div>

      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          onAddFriend();
        }}
      >
        <input
          value={addUsername}
          onChange={(event) => setAddUsername(event.target.value)}
          placeholder="Enter username"
        />
        <button type="submit" className="primary-button">
          Add Friend
        </button>
      </form>

      <div className="friend-list">
        {friends.length ? (
          friends.map((friend) => (
            <article key={friend.id} className="friend-card">
              <div>
                <h3>{friend.username}</h3>
                <p className={`presence presence--${friend.presence}`}>{friend.presence}</p>
              </div>
              <div className="friend-card__actions">
                <button type="button" className="secondary-button" onClick={() => onInvite(friend)}>
                  Invite
                </button>
                <button type="button" className="ghost-button" onClick={() => onRemove(friend.id)}>
                  Remove
                </button>
              </div>
            </article>
          ))
        ) : (
          <p className="empty-state">No friends yet. Add a username to build your game circle.</p>
        )}
      </div>
    </section>
  );
}
