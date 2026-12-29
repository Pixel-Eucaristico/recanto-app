import { getBackendProvider } from '@/backend/backend.config';
import { createBackendWithDeps as createBackend } from '@/backend/backendFactory.core';
import type { Backend } from '@/backend/backend.types';

describe('backend/backend.config & backendFactory', () => {
  it('resolves provider from server env, client env, or defaults to firebase', () => {
    expect(getBackendProvider({ BACKEND_PROVIDER: 'directus' }, true)).toBe('directus');
    expect(getBackendProvider({ BACKEND_PROVIDER: 'firebase' }, true)).toBe('firebase');
    expect(getBackendProvider({ BACKEND_PROVIDER: 'unknown' }, true)).toBe('firebase');

    expect(getBackendProvider({ NEXT_PUBLIC_BACKEND_PROVIDER: 'directus' }, false)).toBe(
      'directus',
    );
    expect(getBackendProvider({ NEXT_PUBLIC_BACKEND_PROVIDER: 'invalid' }, false)).toBe('firebase');
    expect(getBackendProvider()).toBe('firebase');
  });

  it('selects directus or firebase backend cleanly via factory deps', () => {
    const directusBackend = { tag: 'directus' } as unknown as Backend;
    const firebaseBackend = { tag: 'firebase' } as unknown as Backend;

    expect(
      createBackend({
        getProvider: () => 'directus',
        createDirectus: () => directusBackend,
        createFirebase: () => firebaseBackend,
      }),
    ).toBe(directusBackend);

    expect(
      createBackend({
        getProvider: () => 'firebase',
        createDirectus: () => directusBackend,
        createFirebase: () => firebaseBackend,
      }),
    ).toBe(firebaseBackend);
  });
});
