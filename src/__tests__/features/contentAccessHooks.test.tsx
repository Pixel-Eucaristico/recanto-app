import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import {
  useUserGrants,
  type ListGrantedContentIdsFn,
} from '@/features/content-access/hooks/useUserGrants';
import { useCurrentUser } from '@/shared/hooks/useCurrentUser';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';

function GrantsProbe({
  userId,
  listGranted,
}: {
  userId?: string;
  listGranted?: ListGrantedContentIdsFn;
}) {
  const { grantedIds, loading } = useUserGrants(userId, 'book', listGranted);
  return (
    <div>
      <span data-testid="loading">{loading ? 'yes' : 'no'}</span>
      <span data-testid="ids">{Array.from(grantedIds).join(',')}</span>
    </div>
  );
}

function CurrentUserProbe() {
  const current = useCurrentUser();
  return <pre data-testid="current">{current ? JSON.stringify(current) : 'null'}</pre>;
}

function makeAuth(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  return {
    user: null,
    authProviders: [],
    login: async () => {},
    register: async () => {},
    loginWithProvider: async () => {},
    linkGoogleAccount: async () => {},
    createLocalPassword: async () => {},
    loginAs: async () => {},
    logout: async () => {},
    can: () => false,
    loading: false,
    dynamicPermissions: {},
    permissionsLoaded: true,
    ...overrides,
  };
}

describe('content-access hooks & useCurrentUser', () => {
  it('useUserGrants returns empty when userId missing, loads granted ids, and recovers from errors', async () => {
    let calls = 0;
    const { rerender } = render(
      <GrantsProbe
        userId={undefined}
        listGranted={async () => {
          calls++;
          return new Set(['m1']);
        }}
      />,
    );
    expect(calls).toBe(0);
    expect(screen.getByTestId('ids').textContent).toBe('');

    rerender(
      <GrantsProbe
        userId="u1"
        listGranted={async () => {
          calls++;
          return new Set(['m1', 'm2']);
        }}
      />,
    );
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('m1,m2'));
    expect(calls).toBe(1);

    rerender(
      <GrantsProbe
        userId="u2"
        listGranted={async () => {
          throw new Error('network error');
        }}
      />,
    );
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe(''));
  });

  it('useCurrentUser returns null when signed out and merges features when signed in', () => {
    const { rerender } = render(
      <AuthContext.Provider value={makeAuth({ user: null })}>
        <CurrentUserProbe />
      </AuthContext.Provider>,
    );
    expect(screen.getByTestId('current').textContent).toBe('null');

    rerender(
      <AuthContext.Provider
        value={makeAuth({
          user: {
            id: 'u-10',
            name: 'Formador',
            email: 'formador@recanto.org',
            role: 'missionario',
            features: ['custom:grant'],
            birthdate: '1988-09-01',
            created_at: '2026-01-01T00:00:00Z',
          },
          dynamicPermissions: {
            missionario: ['writings:view'],
          },
        })}
      >
        <CurrentUserProbe />
      </AuthContext.Provider>,
    );
    const parsed = JSON.parse(screen.getByTestId('current').textContent || '{}');
    expect(parsed.id).toBe('u-10');
    expect(parsed.features).toContain('custom:grant');
    expect(parsed.features).toContain('writings:view');
  });
});
