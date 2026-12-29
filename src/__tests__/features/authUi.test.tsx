import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FeatureGuard } from '@/components/auth/FeatureGuard';
import { ProtectedRouteView } from '@/components/common/ProtectedRoute';
import { RoleProtectedRouteView } from '@/components/common/RoleProtectedRoute';
import { AuthGuardView } from '@/components/auth-guard';
import { LoginFormView } from '@/features/auth/components/LoginForm';
import { BirthdatePrompt } from '@/features/auth/components/BirthdatePrompt/BirthdatePrompt';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';

function buildAuthValue(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  return {
    user: {
      id: 'u1',
      name: 'Maria',
      email: 'maria@example.com',
      role: 'missionario',
      birthdate: '1990-05-10',
      created_at: '2026-01-01T00:00:00Z',
    },
    authProviders: ['password'],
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

describe('Auth & route protection UI components', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('FeatureGuard renders children when permitted and fallback otherwise', () => {
    const { rerender } = render(
      <AuthContext.Provider value={buildAuthValue({ can: (f) => f === 'manage:calendar' })}>
        <FeatureGuard feature="manage:calendar" fallback={<span>Sem acesso</span>}>
          <span>Agenda liberada</span>
        </FeatureGuard>
      </AuthContext.Provider>,
    );
    expect(screen.getByText('Agenda liberada')).toBeInTheDocument();

    rerender(
      <AuthContext.Provider value={buildAuthValue({ can: () => false })}>
        <FeatureGuard feature="manage:calendar" fallback={<span>Sem acesso</span>}>
          <span>Agenda liberada</span>
        </FeatureGuard>
      </AuthContext.Provider>,
    );
    expect(screen.getByText('Sem acesso')).toBeInTheDocument();
  });

  it('ProtectedRouteView redirects unauthenticated visitors and renders authenticated children', async () => {
    const navCalls: string[] = [];
    const { rerender } = render(
      <AuthContext.Provider value={buildAuthValue({ user: null })}>
        <ProtectedRouteView fallbackPath="/app/login" onNavigate={(p) => navCalls.push(p)}>
          <div>Area privada</div>
        </ProtectedRouteView>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(navCalls).toEqual(['/app/login']);
    });

    rerender(
      <AuthContext.Provider value={buildAuthValue()}>
        <ProtectedRouteView fallbackPath="/app/login" onNavigate={(p) => navCalls.push(p)}>
          <div>Area privada</div>
        </ProtectedRouteView>
      </AuthContext.Provider>,
    );
    expect(screen.getByText('Area privada')).toBeInTheDocument();
  });

  it('RoleProtectedRouteView checks loading, unauthenticated, role, admin and requiredFeature', async () => {
    const navCalls: string[] = [];
    const { rerender } = render(
      <AuthContext.Provider value={buildAuthValue({ user: null })}>
        <RoleProtectedRouteView allowedRoles={['admin']} onNavigate={(p) => navCalls.push(p)}>
          <div>Painel</div>
        </RoleProtectedRouteView>
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(navCalls).toEqual(['/app/login']));

    rerender(
      <AuthContext.Provider value={buildAuthValue()}>
        <RoleProtectedRouteView
          allowedRoles={['admin']}
          fallbackPath="/negado"
          onNavigate={(p) => navCalls.push(p)}
        >
          <div>Painel</div>
        </RoleProtectedRouteView>
      </AuthContext.Provider>,
    );
    await waitFor(() => expect(navCalls).toContain('/negado'));

    rerender(
      <AuthContext.Provider value={buildAuthValue({ can: (f) => f === 'writings:view' })}>
        <RoleProtectedRouteView
          allowedRoles={['admin']}
          requiredFeature="writings:view"
          onNavigate={(p) => navCalls.push(p)}
        >
          <div>Painel liberado</div>
        </RoleProtectedRouteView>
      </AuthContext.Provider>,
    );
    expect(await screen.findByText('Painel liberado')).toBeInTheDocument();
  });

  it('AuthGuardView handles loading, auth redirects and children visibility', async () => {
    const navCalls: string[] = [];
    const { rerender } = render(
      <AuthGuardView user={null} loading={true} onNavigate={(p) => navCalls.push(p)}>
        <span>Secao</span>
      </AuthGuardView>,
    );
    expect(screen.queryByText('Secao')).not.toBeInTheDocument();

    rerender(
      <AuthGuardView
        user={null}
        loading={false}
        requireAuth={true}
        onNavigate={(p) => navCalls.push(p)}
      >
        <span>Secao</span>
      </AuthGuardView>,
    );
    await waitFor(() => expect(navCalls).toContain('/login'));

    rerender(
      <AuthGuardView
        user={{ id: 'u1' }}
        loading={false}
        requireAuth={false}
        onNavigate={(p) => navCalls.push(p)}
      >
        <span>Login only</span>
      </AuthGuardView>,
    );
    await waitFor(() => expect(navCalls).toContain('/dashboard'));

    rerender(
      <AuthGuardView
        user={{ id: 'u1' }}
        loading={false}
        requireAuth={true}
        onNavigate={(p) => navCalls.push(p)}
      >
        <span>Conteudo ativo</span>
      </AuthGuardView>,
    );
    expect(screen.getByText('Conteudo ativo')).toBeInTheDocument();
  });

  it('LoginFormView handles email login, registration validation, errors and Google provider', async () => {
    const loggedIn: Array<[string, string]> = [];
    const registered: string[] = [];
    const navigated: string[] = [];
    const providers: string[] = [];

    const { rerender } = render(
      <AuthContext.Provider
        value={buildAuthValue({
          login: async (email, password) => {
            loggedIn.push([email, password]);
          },
          loginWithProvider: async (p) => {
            providers.push(p);
          },
        })}
      >
        <LoginFormView onNavigate={(p) => navigated.push(p)} />
      </AuthContext.Provider>,
    );

    fireEvent.change(screen.getByPlaceholderText('seu@email.com'), {
      target: { value: 'maria@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('******'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(loggedIn).toEqual([['maria@example.com', '123456']]));
    expect(navigated).toEqual(['/app/dashboard']);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Google' })).toBeEnabled());

    fireEvent.click(screen.getByRole('button', { name: 'Google' }));
    await waitFor(() => expect(providers).toEqual(['google']));

    rerender(
      <AuthContext.Provider
        value={buildAuthValue({
          register: async (_e, _p, name) => {
            registered.push(name);
          },
        })}
      >
        <LoginFormView isRegister={true} onNavigate={(p) => navigated.push(p)} />
      </AuthContext.Provider>,
    );

    fireEvent.change(screen.getByPlaceholderText('Seu nome'), { target: { value: 'Joao' } });
    fireEvent.change(screen.getByPlaceholderText('seu@email.com'), {
      target: { value: 'joao@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('******'), { target: { value: 'segredo1' } });
    const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '2000-01-15' } });
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => expect(registered).toEqual(['Joao']));
  });

  it('BirthdatePrompt validates date, saves via updateUser, and handles remind later', async () => {
    const updates: Array<{ id: string; birthdate: string }> = [];
    let reloaded = 0;

    const { unmount } = render(
      <AuthContext.Provider
        value={buildAuthValue({
          user: {
            id: 'u1',
            name: 'Maria',
            email: 'maria@example.com',
            role: 'recantiano',
            created_at: '2026-01-01T00:00:00Z',
          },
        })}
      >
        <BirthdatePrompt
          updateUser={async (id, data) => {
            updates.push({ id, birthdate: data.birthdate });
          }}
          onReload={() => {
            reloaded++;
          }}
        />
      </AuthContext.Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(screen.getByText('Informe a data de nascimento.')).toBeInTheDocument();

    const input = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '1998-04-20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(updates).toEqual([{ id: 'u1', birthdate: '1998-04-20' }]));
    expect(reloaded).toBe(1);
    unmount();

    render(
      <AuthContext.Provider
        value={buildAuthValue({
          user: {
            id: 'u2',
            name: 'Jose',
            email: 'jose@example.com',
            role: 'pai',
            created_at: '2026-01-01T00:00:00Z',
          },
        })}
      >
        <BirthdatePrompt />
      </AuthContext.Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lembrar depois' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
