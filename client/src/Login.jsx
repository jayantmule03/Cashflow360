import { useState } from 'react';
import api, { message } from './api';

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

function isValidEmail(raw) {
  const email = (raw || '').trim();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) return false;
  const [local] = email.split('@');
  return Boolean(local && local.length <= 64 && !local.startsWith('.') && !local.endsWith('.') && !local.includes('..'));
}

export default function Login({ onDone }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function toggleMode() {
    setNew((prev) => !prev);
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    const payload = Object.fromEntries(new FormData(e.target));
    const email = (payload.email || '').trim();
    const password = payload.password || '';

    if (isNew) {
      const name = (payload.name || '').trim();
      if (name.length < 2 || name.length > 60) {
        setError('Name must be between 2 and 60 characters');
        return;
      }
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address (e.g. name@example.com)');
      return;
    }
    if (isNew && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/.test(password)) {
      setError('Password needs 8+ characters with upper case, lower case and a number');
      return;
    }

    setBusy(true);
    try {
      const { data } = await api.post(`/auth/${isNew ? 'register' : 'login'}`, {
        ...payload,
        email,
        ...(isNew ? { name: payload.name.trim() } : {}),
      });
      localStorage.setItem('token', data.data.token);
      onDone();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={submit} noValidate className="card w-full max-w-sm space-y-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">CashFlow360</h1>
          <p className="text-sm text-slate-500 mt-1">
            {isNew ? 'Create your business account' : 'Sign in to manage your business cash flow'}
          </p>
        </div>

        {isNew && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="name">Your name</label>
            <input id="name" className="field" name="name" placeholder="e.g. Jayant Mule" minLength={2} maxLength={60} required />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="email">Email</label>
          <input id="email" className="field" name="email" type="email" placeholder="you@business.com" required />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="password">Password</label>
          <input id="password" className="field" name="password" type="password" placeholder="••••••••" required />
          {isNew && (
            <p className="text-xs text-slate-500 mt-1">
              Use 8+ characters with uppercase, lowercase, and a number.
            </p>
          )}
        </div>

        {error && <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

        <button className="btn w-full" disabled={busy}>
          {busy ? 'Please wait…' : isNew ? 'Create account' : 'Sign in'}
        </button>

        <div className="text-center">
          <button type="button" className="text-sm text-slate-600 underline hover:text-slate-900 cursor-pointer" onClick={toggleMode}>
            {isNew ? 'I already have an account' : 'Create a new account'}
          </button>
        </div>
      </form>
    </main>
  );
}
