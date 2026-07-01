import { useState } from 'react';
import { SERVER_URL } from './config.js';

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${SERVER_URL}/${mode === 'register' ? 'api/register' : 'api/login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }

      onLogin({ username: data.username, token: data.token });
    } catch (err) {
      setError('Could not reach the server. Is it running?');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(name) {
    setUsername(name);
    setPassword(`${name}123`);
    setConfirmPassword(`${name}123`);
  }

  function toggleMode(nextMode) {
    setMode(nextMode);
    setError('');
    setPassword('');
    setConfirmPassword('');
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-mark">＃</div>
        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            className={mode === 'login' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => toggleMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => toggleMode('register')}
          >
            Register
          </button>
        </div>
        <h1>{mode === 'login' ? 'Sign in to chat' : 'Create an account'}</h1>
        <p className="auth-sub">
          {mode === 'login'
            ? 'Use a seeded account or a user you registered here.'
            : 'Create a simple in-memory account for this demo app.'}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          <label>
            Username
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="alice"
              autoComplete="username"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="alice123"
              autoComplete="current-password"
              required
            />
          </label>

          {mode === 'register' && (
            <label>
              Confirm password
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="repeat password"
                autoComplete="new-password"
                required
              />
            </label>
          )}

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" disabled={loading}>
            {loading ? (mode === 'login' ? 'Signing in…' : 'Creating…') : (mode === 'login' ? 'Sign in' : 'Create account')}
          </button>
        </form>

        {mode === 'login' ? (
          <div className="auth-demo">
            <span>Quick fill:</span>
            <button type="button" className="chip" onClick={() => fillDemo('alice')}>alice</button>
            <button type="button" className="chip" onClick={() => fillDemo('bob')}>bob</button>
          </div>
        ) : (
          <div className="auth-demo">Accounts are stored in memory until the server restarts.</div>
        )}
      </div>
    </div>
  );
}
