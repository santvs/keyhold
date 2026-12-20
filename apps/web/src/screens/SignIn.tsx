import { useState } from 'react';
import { brand } from '@keyhold/brand';
import { api, ApiFailure, session } from '../lib/api';

// Development sign in (the seeded accounts). Replaced by the auth provider in Phase 3.
const ACCOUNTS = [
  { email: 'alex@evergreen.test', name: 'Alex Moreno', role: 'manager, Evergreen Rentals' },
  { email: 'mark@owner.test', name: 'Mark Ellison', role: 'owner' },
  { email: 'priya@tenant.test', name: 'Priya Raman', role: 'tenant' },
  { email: 'lee@lakeview.test', name: 'Lee Park', role: 'manager, Lakeview Holdings' },
];

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [error, setError] = useState<string | null>(null);
  async function signIn(email: string) {
    setError(null);
    try {
      const { token } = await api<{ token: string }>('/auth/dev-token', { method: 'POST', body: JSON.stringify({ email }) });
      session.set(token);
      onSignedIn();
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : `Could not reach the ${brand.name} API. Is it running on port 4000?`);
    }
  }
  return (
    <div className="signin">
      <h1 className="serif">Sign in to {brand.name}</h1>
      <p style={{ color: 'var(--soft)' }}>Development accounts from the seed data. Choose one to see that person's view.</p>
      {error && <div className="notice" role="alert">{error}</div>}
      <div className="list">
        {ACCOUNTS.map((a) => (
          <button key={a.email} className="row" onClick={() => signIn(a.email)}>
            <span className="tx"><div className="t">{a.name}</div><div className="s">{a.role}</div></span>
          </button>
        ))}
      </div>
    </div>
  );
}
