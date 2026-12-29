import { createStore } from 'jotai';
import type { User } from 'firebase/auth';
import { isAuthenticatedAtom, loadingAtom, userAtom } from '@/lib/auth-store';

describe('lib/auth-store', () => {
  it('exposes expected default atom values and derives authentication state', () => {
    const store = createStore();
    expect(store.get(userAtom)).toBeNull();
    expect(store.get(loadingAtom)).toBe(true);
    expect(store.get(isAuthenticatedAtom)).toBe(false);

    store.set(userAtom, { uid: 'user-1' } as User);
    store.set(loadingAtom, false);

    expect(store.get(isAuthenticatedAtom)).toBe(true);
    expect(store.get(loadingAtom)).toBe(false);

    store.set(userAtom, null);
    expect(store.get(isAuthenticatedAtom)).toBe(false);
  });
});
