import { useState } from 'react';
import {
  ArrowRight,
  Droplet,
  Eye,
  EyeOff,
  HeartPulse,
  CalendarDays,
  ChartNoAxesCombined
} from 'lucide-react';
import { request } from './api.js';

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <Droplet fill="currentColor" size={20} />
      </span>
      <span>
        Sweety<span className="brand-dot">.</span>
      </span>
    </div>
  );
}

export default function Auth({ onSession }) {
  const [register, setRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      onSession(
        await request('/auth/' + (register ? 'register' : 'login'), {
          method: 'POST',
          body: { name, email, password }
        })
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-shell">
      <section className="auth-art">
        <Brand />
        <div>
          <div className="auth-illustration">
            <span className="art-orbit orbit-one" />
            <span className="art-orbit orbit-two" />
            <div className="art-center">
              <HeartPulse size={66} strokeWidth={1.5} />
            </div>
            <span className="art-tile tile-a">
              <Droplet size={25} />
              <strong>
                118 <small>mg/dl</small>
              </strong>
            </span>
            <span className="art-tile tile-b">
              <CalendarDays size={23} />
              <span>Daily diary</span>
            </span>
          </div>
          <h1>
            Small daily habits.
            <br />A clearer picture.
          </h1>
          <p>A simple place to keep track of your glucose readings, one day at a time.</p>
          <div className="auth-feature">
            <ChartNoAxesCombined size={19} /> Daily and monthly insights
          </div>
        </div>
        <small>Personal glucose diary · Not a medical advice tool</small>
      </section>
      <section className="auth-main">
        <div className="auth-card">
          <div className="mobile-brand">
            <Brand />
          </div>
          <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
          <p className="muted">
            {register
              ? 'Start keeping your own glucose diary.'
              : 'Log in to access your personal glucose diary.'}
          </p>
          <form onSubmit={submit} className="fields">
            {register && (
              <>
                <label htmlFor="name">Full name</label>
                <input
                  id="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  required
                  maxLength={100}
                />
              </>
            )}
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
            <label htmlFor="password">Password</label>
            <div className="input-unit password">
              <input
                id="password"
                type={show ? 'text' : 'password'}
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={register ? 'At least 8 characters' : 'Enter your password'}
                required
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={show ? 'Hide password' : 'Show password'}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="primary auth-submit" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Create account' : 'Log in'}
              <ArrowRight size={18} />
            </button>
          </form>
          <p className="switch-auth">
            {register ? 'Already have an account?' : 'New to Sweety?'}{' '}
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setRegister(!register);
                setError('');
              }}
            >
              {register ? 'Log in' : 'Sign up'}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
