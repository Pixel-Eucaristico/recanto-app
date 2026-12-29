import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { Star } from 'lucide-react';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { evaluateAccess } from '@/shared/content-access/accessGate';
import {
  AGE_RATINGS,
  computeAge,
  getAgeRatingInfo,
  meetsAgeRequirement,
} from '@/shared/content-access/ageRating';
import { useAccess } from '@/shared/hooks/useAccess';
import { downloadCsv, toCsv } from '@/shared/utils/csv';
import {
  computeStreak,
  daysSince,
  formatDateTime,
  formatDayKey,
  formatDuration,
  formatRelative,
  formatRelativeDateTime,
  formatShortDate,
  lastDayKeys,
} from '@/shared/utils/datetime';
import { StatCard } from '@/shared/components/StatCard';
import { TagInput } from '@/shared/components/TagInput';
import { Timeline, TimelineItem } from '@/shared/components/Timeline';
import { Tooltip } from '@/shared/components/Tooltip';
import { UserGrantPicker } from '@/shared/components/UserGrantPicker';
import { ChartCard } from '@/shared/components/charts/ChartCard';
import { Sparkline } from '@/shared/components/charts/Sparkline';
import type { FirebaseUser } from '@/types/firebase-entities';

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-admin',
    name: 'Admin',
    email: 'admin@example.com',
    role: 'admin',
    created_at: '2025-01-01T00:00:00Z',
  },
  authProviders: ['password'],
  login: async () => {},
  register: async () => {},
  loginWithProvider: async () => {},
  linkGoogleAccount: async () => {},
  createLocalPassword: async () => {},
  loginAs: async () => {},
  logout: async () => {},
  can: (f) => f === 'dashboard:view',
  loading: false,
  dynamicPermissions: { admin: ['formation:manage', 'formation:review'] },
  permissionsLoaded: true,
};

describe('Wave 10A — src/shared content-access, hooks, utils & UI widgets', () => {
  it('evaluateAccess e ageRating cobrem regras de acesso e faixa etária', () => {
    expect(
      evaluateAccess({ id: 'c1', required_roles: [], age_rating: 'L' }, null, new Set()),
    ).toEqual({
      allowed: false,
      reason: 'not_authenticated',
    });
    expect(
      evaluateAccess(
        { id: 'c1', required_roles: [], age_rating: 'L' },
        { uid: 'u1', role: 'admin' },
        new Set(),
      ),
    ).toEqual({ allowed: true });
    expect(
      evaluateAccess(
        { id: 'c1', required_roles: [], age_rating: 'L' },
        { uid: 'u1', role: 'visitante' },
        new Set(['c1']),
      ),
    ).toEqual({
      allowed: true,
    });
    expect(
      evaluateAccess(
        { id: 'c1', required_roles: ['missionario'], age_rating: 'L' },
        { uid: 'u1', role: 'visitante' },
        new Set(),
      ),
    ).toEqual({ allowed: false, reason: 'role' });
    expect(
      evaluateAccess(
        { id: 'c1', required_roles: [], age_rating: '14' },
        { uid: 'u1', role: 'visitante' },
        new Set(),
      ),
    ).toEqual({
      allowed: false,
      reason: 'no_birthdate',
      minAge: 14,
    });
    expect(
      evaluateAccess(
        { id: 'c1', required_roles: [], age_rating: '18' },
        { uid: 'u1', role: 'visitante', birthdate: '2020-01-01' },
        new Set(),
      ),
    ).toEqual({ allowed: false, reason: 'age', minAge: 18 });
    expect(
      evaluateAccess(
        { id: 'c1', age_rating: 'L', required_roles: ['visitante'] },
        { uid: 'u1', role: 'visitante' },
        new Set(),
      ),
    ).toEqual({ allowed: true });

    expect(AGE_RATINGS).toHaveLength(6);
    expect(() => getAgeRatingInfo('99' as never)).toThrow();
    expect(Number.isNaN(computeAge('invalid-date'))).toBe(true);
    expect(computeAge('2000-12-31', new Date(2026, 0, 1))).toBe(25);
    expect(meetsAgeRequirement(undefined, 'L')).toBe(true);
    expect(meetsAgeRequirement(undefined, '10')).toBe(false);
    expect(meetsAgeRequirement('bad', '10')).toBe(false);
  });

  it('useAccess combina AuthContext com permissões de formação', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AuthContext.Provider value={adminAuth}>{children}</AuthContext.Provider>
    );
    const { result } = renderHook(() => useAccess(), { wrapper });
    expect(result.current.isAdmin).toBe(true);
    expect(result.current.loading).toBe(false);
    expect(result.current.can('dashboard:view')).toBe(true);
    expect(result.current.isFormatorLike).toBe(true);
    expect(result.current.isFormatorOfTrack({ formator_ids: [] })).toBe(true);
  });

  it('csv.ts gera RFC 4180 e dispara download via URL DI', () => {
    expect(toCsv([])).toBe('');
    const csv = toCsv([
      { nome: 'Ana, "A"', nota: null, pontos: 10 },
      { nome: 'João\nSilva', nota: undefined, pontos: 20 },
    ]);
    expect(csv).toContain('"Ana, ""A"""');
    expect(csv).toContain('"João\nSilva"');

    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];
    downloadCsv('dados.csv', csv, {
      createObjectURL: () => {
        createdUrls.push('blob:mock-1');
        return 'blob:mock-1';
      },
      revokeObjectURL: (u) => {
        revokedUrls.push(u);
      },
    });
    expect(createdUrls).toEqual(['blob:mock-1']);
    expect(revokedUrls).toEqual(['blob:mock-1']);
  });

  it('datetime.ts formata datas relativas, durações, janelas e streaks', () => {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 86_400_000);
    const threeDaysAgo = new Date(now.getTime() - 3 * 86_400_000);
    const future = new Date(now.getTime() + 10 * 86_400_000);
    const oldDate = new Date(2024, 2, 12, 14, 30);

    expect(formatDayKey('bad')).toBe('');
    expect(daysSince('bad')).toBe(0);
    expect(formatRelative(null)).toBe('');
    expect(formatRelative('invalid')).toBe('');
    expect(formatRelative(now)).toBe('hoje');
    expect(formatRelative(yesterday)).toBe('ontem');
    expect(formatRelative(threeDaysAgo)).toBe('3 dias atrás');
    expect(formatRelative(future)).not.toBe('');
    expect(formatShortDate(null)).toBe('');
    expect(formatShortDate(oldDate)).toContain('2024');
    expect(formatRelativeDateTime(null)).toBe('');
    expect(formatRelativeDateTime(now)).toMatch(/^hoje,/);
    expect(formatRelativeDateTime(yesterday)).toMatch(/^ontem,/);
    expect(formatRelativeDateTime(threeDaysAgo)).toMatch(/^3 dias atrás,/);
    expect(formatRelativeDateTime(oldDate)).toContain('2024');
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime(oldDate)).toContain('2024');

    expect(formatDuration(0)).toBe('');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(600)).toBe('10 min');
    expect(formatDuration(3600)).toBe('1h');
    expect(formatDuration(4800)).toBe('1h 20min');

    const keys = lastDayKeys(3, now);
    expect(keys).toHaveLength(3);
    expect(computeStreak([], now)).toBe(0);
    expect(computeStreak(keys, now)).toBe(3);
    expect(computeStreak([keys[0], keys[1]], now)).toBe(2);
  });

  it('StatCard, TagInput, Timeline, Tooltip, ChartCard e Sparkline renderizam e interagem', () => {
    const clicks: string[] = [];
    const tags: Array<{ text: string; color: string }> = [];

    const { unmount } = render(
      <div>
        <StatCard
          label="Concluídas"
          value={42}
          icon={<Star className="w-4 h-4" />}
          color="text-primary"
          trend={[10, 20, 15, 30]}
          delta={{ value: 5, label: 'vs semana', upIsGood: true }}
          hint="Atualizado agora"
          onClick={() => clicks.push('stat')}
          active
        />
        <StatCard
          label="Parados"
          value={0}
          icon={<Star className="w-4 h-4" />}
          color="text-warning"
          delta={{ value: -2, label: 'sem variação', upIsGood: false }}
        />
        <StatCard
          label="Neutro"
          value={1}
          icon={<Star className="w-4 h-4" />}
          color="text-info"
          delta={{ value: 0, label: 'igual' }}
        />
        <Sparkline values={[1]} ariaLabel="curto" />
        <TagInput
          onSave={(t, c) => tags.push({ text: t, color: c })}
          onClose={() => clicks.push('tag-close')}
        />
        <Timeline>
          <TimelineItem tone="success">Passo 1</TimelineItem>
          <TimelineItem tone="error">Passo 2</TimelineItem>
          <TimelineItem tone="warning">Passo 3</TimelineItem>
          <TimelineItem tone="primary">Passo 4</TimelineItem>
          <TimelineItem>Passo 5</TimelineItem>
        </Timeline>
        <Tooltip tip="Ajuda" position="bottom">
          <span>Alvo</span>
        </Tooltip>
        <ChartCard
          title="Progresso"
          subtitle="Por semana"
          columns={[
            { key: 'semana', label: 'Semana' },
            { key: 'total', label: 'Total', numeric: true },
          ]}
          rows={[{ semana: 'S1', total: 12 }]}
        >
          <div>Canvas aqui</div>
        </ChartCard>
        <ChartCard title="Vazio" columns={[{ key: 'a', label: 'A' }]} rows={[]}>
          <div>Nunca aparece</div>
        </ChartCard>
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Concluídas/i }));
    expect(clicks).toContain('stat');

    fireEvent.click(screen.getByTitle('Verde'));
    fireEvent.change(screen.getByPlaceholderText('Texto do marcador...'), {
      target: { value: 'Importante' },
    });
    fireEvent.keyDown(screen.getByPlaceholderText('Texto do marcador...'), { key: 'Enter' });
    expect(tags).toEqual([{ text: 'Importante', color: 'green' }]);

    fireEvent.click(screen.getByTitle('Ver tabela'));
    expect(screen.getByText('S1')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Ver gráfico'));
    expect(screen.getByText('Canvas aqui')).toBeInTheDocument();

    unmount();
  });

  it('UserGrantPicker carrega, filtra, adiciona e remove concessões', async () => {
    const users: FirebaseUser[] = [
      {
        id: 'u1',
        name: 'Clara Assis',
        email: 'clara@example.com',
        role: 'visitante',
        created_at: '',
      },
      {
        id: 'u2',
        name: 'Pedro Rocha',
        email: 'pedro@example.com',
        role: 'visitante',
        created_at: '',
      },
    ];
    const updates: string[][] = [];

    const { rerender, unmount } = render(
      <UserGrantPicker
        selectedUserIds={['u1']}
        onChange={(ids) => updates.push(ids)}
        loadUsers={async () => users}
      />,
    );

    await waitFor(() => expect(screen.getByText('Clara Assis')).toBeInTheDocument());

    // Search and select u2
    fireEvent.change(screen.getByPlaceholderText('Buscar por nome ou email...'), {
      target: { value: 'pedro' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Pedro Rocha/i }));
    expect(updates[0]).toEqual(['u1', 'u2']);

    // No match search
    fireEvent.change(screen.getByPlaceholderText('Buscar por nome ou email...'), {
      target: { value: 'inexistente' },
    });
    expect(screen.getByText('Nenhum usuário encontrado.')).toBeInTheDocument();

    // Remove Clara Assis badge
    rerender(
      <UserGrantPicker
        selectedUserIds={['u1', 'u2']}
        onChange={(ids) => updates.push(ids)}
        loadUsers={async () => users}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getAllByTitle('Remover')[0]);
    });
    unmount();
  });
});
