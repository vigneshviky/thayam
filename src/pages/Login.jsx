import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

export default function Login({ profile, onSignIn, busy, error, isConfigured }) {
  const [form, setForm] = useState({
    email: '',
    password: '',
    username: '',
  });

  if (profile) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div>
          <p className="eyebrow">{isConfigured ? 'Supabase Auth' : 'Local Dev Auth Mode'}</p>
          <h1>Enter the Thayam arena</h1>
          <p>
            Sign in with email and password. If the account does not exist yet, it will be created on
            first login.
          </p>
        </div>

        <form
          className="auth-form"
          onSubmit={async (event) => {
            event.preventDefault();
            await onSignIn(form);
          }}
        >
          <label>
            Username
            <input
              value={form.username}
              onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))}
              placeholder="thayam_master"
            />
          </label>
          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              placeholder="player@example.com"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
              placeholder="Minimum 6 characters"
              required
            />
          </label>
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? 'Entering...' : 'Sign In / Sign Up'}
          </button>
          <Link className="secondary-button secondary-button--link" to="/play-now">
            Play Without Login
          </Link>
        </form>

        {error ? <p className="error-banner">{error}</p> : null}
      </section>
    </main>
  );
}
