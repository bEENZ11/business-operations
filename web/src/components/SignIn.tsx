import { useState } from 'react';
import { BotAvatar } from '../avatar/BotAvatar';
import { api } from '../lib/api';
import { useStore } from '../store';
import { TrafficLights } from './Sidebar';

export function SignIn() {
  const devLogin = useStore((s) => s.devLogin);
  const checkAuth = useStore((s) => s.checkAuth);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) { setError('Enter an email address.'); return; }
    setBusy(true); setError(null);
    try {
      if (mode === 'signup') await api.signup(email.trim(), password, name.trim() || undefined);
      else await api.login(email.trim(), password);
      await checkAuth();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  const dev = async () => {
    if (!email.includes('@')) { setError('Enter an email address.'); return; }
    setBusy(true); setError(null);
    try { await api.devLogin(email.trim(), name.trim() || undefined); await checkAuth(); } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <div className="signin">
      <div className="signin__chrome"><TrafficLights /></div>
      <div className="signin__card">
        <div className="signin__hero">
          <BotAvatar shape="blob" color="black" size={84} />
        </div>
        <h1 className="signin__title">Business Ops</h1>
        <p className="signin__sub">AI teammates that take the admin off your plate, from enquiries and quotes to chasing invoices.</p>
        <form className="signin__dev" onSubmit={submit}>
          {mode === 'signup' && <input className="text-input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" autoComplete="name" />}
          <input className="text-input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" autoComplete="email" />
          <input className="text-input" type="password" placeholder={mode === 'signup' ? 'Password (10 characters or more)' : 'Password'} value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
          <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? 'One moment…' : mode === 'signup' ? 'Create account' : 'Sign in'}</button>
          <button type="button" className="link-btn" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(null); }}>
            {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
          </button>
          {devLogin && (
            <>
              <div className="signin__divider"><span>Dev sign-in</span></div>
              <button type="button" className="btn btn--secondary" disabled={busy} onClick={dev}>Continue with just the email above</button>
            </>
          )}
        </form>
        {error && <div className="card__error signin__error">{error}</div>}
      </div>
    </div>
  );
}
