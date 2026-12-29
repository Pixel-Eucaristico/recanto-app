import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { useRequireFeature } from '@/hooks/useRequireFeature';

function makeAuth(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  const noopAsync = async () => {};
  return {
    user: null,
    authProviders: [],
    login: noopAsync,
    register: noopAsync,
    loginWithProvider: noopAsync,
    linkGoogleAccount: noopAsync,
    createLocalPassword: noopAsync,
    loginAs: noopAsync,
    logout: noopAsync,
    can: () => false,
    loading: false,
    dynamicPermissions: {},
    permissionsLoaded: true,
    ...overrides,
  };
}

function renderWithProviders(
  feature: string,
  redirectTo: string | undefined,
  authValue: AuthContextProps,
  pushed: string[],
) {
  const router: AppRouterInstance = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: (href: string) => {
      pushed.push(href);
    },
    replace: () => {},
    prefetch: () => {},
  };

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AppRouterContext.Provider value={router}>
        <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
      </AppRouterContext.Provider>
    );
  }

  return renderHook(() => useRequireFeature(feature, redirectTo), { wrapper: Wrapper });
}

describe('hooks/useRequireFeature', () => {
  it('does not redirect while auth is still loading', () => {
    const pushed: string[] = [];
    const { result } = renderWithProviders(
      'manage:cms',
      undefined,
      makeAuth({ loading: true, can: () => false }),
      pushed,
    );

    expect(result.current).toEqual({ isLoading: true, hasAccess: false });
    expect(pushed).toEqual([]);
  });

  it('grants access without redirecting when user has the required feature', () => {
    const pushed: string[] = [];
    const { result } = renderWithProviders(
      'manage:cms',
      undefined,
      makeAuth({
        user: {
          id: 'u1',
          email: 'a@b.com',
          name: 'Admin',
          role: 'admin',
        } as AuthContextProps['user'],
        loading: false,
        can: (f) => f === 'manage:cms',
      }),
      pushed,
    );

    expect(result.current).toEqual({ isLoading: false, hasAccess: true });
    expect(pushed).toEqual([]);
  });

  it('redirects to default or custom route when unauthenticated or lacking feature', () => {
    const origWarn = console.warn;
    console.warn = () => {};
    try {
      const pushedDefault: string[] = [];
      renderWithProviders('manage:users', undefined, makeAuth({ loading: false }), pushedDefault);
      expect(pushedDefault).toEqual(['/app/dashboard']);

      const pushedCustom: string[] = [];
      renderWithProviders(
        'manage:users',
        '/app/login',
        makeAuth({
          user: {
            id: 'u2',
            email: 'm@b.com',
            name: 'M',
            role: 'recantiano',
          } as AuthContextProps['user'],
          loading: false,
          can: () => false,
        }),
        pushedCustom,
      );
      expect(pushedCustom).toEqual(['/app/login']);
    } finally {
      console.warn = origWarn;
    }
  });
});
