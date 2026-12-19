import type { ApiError } from '@keyhold/contracts';

const TOKEN_KEY = 'keyhold.token';

export const session = {
  get: (): string | null => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t: string) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* private mode */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } },
};

export class ApiFailure extends Error {
  constructor(public status: number, public body: ApiError) { super(body.error); }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = session.get();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
  const body = res.status === 204 ? null : await res.json().catch(() => ({ error: 'Unexpected response' }));
  if (!res.ok) throw new ApiFailure(res.status, body as ApiError);
  return body as T;
}

export const dollars = (cents: number | null | undefined) =>
  cents == null ? '' : '$' + (cents / 100).toLocaleString('en-US', { maximumFractionDigits: cents % 100 ? 2 : 0 });
