import { clearSession, getSession, isAuthenticated, setSession } from '@/utils/auth';

describe('utils/auth', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns false and null when no session is stored', () => {
    expect(isAuthenticated()).toBe(false);
    expect(getSession()).toBeNull();
  });

  it('stores, reads, and clears a session token', () => {
    setSession('token-abc');
    expect(isAuthenticated()).toBe(true);
    expect(getSession()).toBe('token-abc');

    clearSession();
    expect(isAuthenticated()).toBe(false);
    expect(getSession()).toBeNull();
  });

  it('treats an empty string token as unauthenticated', () => {
    setSession('');
    expect(isAuthenticated()).toBe(false);
    expect(getSession()).toBe('');
  });
});
