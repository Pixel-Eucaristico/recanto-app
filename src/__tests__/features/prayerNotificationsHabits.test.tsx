import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Notification } from '@/domain/notifications/types';
import type { PrayerIntention } from '@/domain/prayer/types';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { DayCheckbox } from '@/features/habits/components/HabitChecklist/components/DayCheckbox';
import {
  buildDays,
  dateKey,
  isWithinGrace,
} from '@/features/habits/components/HabitChecklist/utils/habitChecklistUtils';
import {
  HabitForm,
  type HabitFormState,
} from '@/features/habits/components/HabitConfig/components/HabitForm';
import { StreakBadge } from '@/features/habits/components/StreakBadge/StreakBadge';
import { NotificationBell } from '@/features/notifications/components/NotificationBell/NotificationBell';
import { PrayerCenterButton } from '@/features/prayer/components/PrayerCenterButton/PrayerCenterButton';

function makeAuth(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  return {
    user: {
      id: 'u1',
      name: 'Ana',
      email: 'ana@recanto.org',
      role: 'missionario',
      features: ['read:prayer'],
      created_at: '2026-01-01T00:00:00Z',
    },
    authProviders: [],
    login: async () => {},
    register: async () => {},
    loginWithProvider: async () => {},
    linkGoogleAccount: async () => {},
    createLocalPassword: async () => {},
    loginAs: async () => {},
    logout: async () => {},
    can: (feature) => feature === 'read:prayer',
    loading: false,
    dynamicPermissions: {},
    permissionsLoaded: true,
    ...overrides,
  };
}

describe('PrayerCenter, NotificationBell & Habits UI', () => {
  it('PrayerCenterButton checks permission and opens modal to create & pray intentions', async () => {
    const intentions: PrayerIntention[] = [
      {
        id: 'p1',
        body: 'Pela paz nas familias',
        kind: 'comunidade',
        anonymous: false,
        created_by: 'u2',
        created_by_name: 'Carlos',
        prayed_count: 3,
        answered: false,
        created_at: new Date().toISOString(),
      },
    ];
    const prayed = new Set<string>();

    const service = {
      list: async () => [...intentions],
      hasUserPrayed: async (_uid: string, iid: string) => prayed.has(iid),
      create: async (input: {
        user_id: string;
        body: string;
        kind: PrayerIntention['kind'];
        anonymous: boolean;
      }) => {
        const created: PrayerIntention = {
          id: `p${intentions.length + 1}`,
          body: input.body,
          kind: input.kind,
          anonymous: input.anonymous,
          created_by: input.user_id,
          created_by_name: 'Ana',
          prayed_count: 0,
          answered: false,
          created_at: new Date().toISOString(),
        };
        intentions.unshift(created);
        return created;
      },
      pray: async (_uid: string, iid: string) => {
        prayed.add(iid);
        const found = intentions.find((i) => i.id === iid)!;
        found.prayed_count += 1;
        return { intention: { ...found } };
      },
    };

    const { rerender } = render(
      <AuthContext.Provider value={makeAuth({ can: () => false })}>
        <PrayerCenterButton modalService={service} />
      </AuthContext.Provider>,
    );
    expect(screen.queryByLabelText('Central de Oração')).not.toBeInTheDocument();

    rerender(
      <AuthContext.Provider value={makeAuth()}>
        <PrayerCenterButton modalService={service} />
      </AuthContext.Provider>,
    );

    fireEvent.click(screen.getByLabelText('Central de Oração'));
    expect(await screen.findByText('Pela paz nas familias')).toBeInTheDocument();

    // Pray on existing intention
    fireEvent.click(screen.getByRole('button', { name: /Orar/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Orei/i })).toBeDisabled());

    // Compose and create an anonymous intention
    fireEvent.click(screen.getByRole('button', { name: /Intenção/i }));
    fireEvent.change(screen.getByPlaceholderText('Ex: Pela conversão de minha família...'), {
      target: { value: 'Pela saude de todos' },
    });
    fireEvent.click(screen.getByLabelText('Anônimo'));
    fireEvent.click(screen.getByRole('button', { name: /Publicar/i }));

    expect(await screen.findByText('Pela saude de todos')).toBeInTheDocument();
  });

  it('NotificationBell loads unread count, marks individual and all read', async () => {
    const items: Notification[] = [
      {
        id: 'n1',
        user_id: 'u1',
        kind: 'forum_reply',
        title: 'Nova resposta no forum',
        body: 'Confira o comentario',
        read: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'n2',
        user_id: 'u1',
        kind: 'lesson_completed',
        title: 'Aula concluida',
        read: false,
        link: '/app/dashboard',
        created_at: new Date(Date.now() - 86400000).toISOString(),
      },
    ];
    const readIds: string[] = [];
    let markedAll = 0;

    const service = {
      list: async () => items,
      markRead: async (id: string) => {
        readIds.push(id);
      },
      markAllRead: async () => {
        markedAll++;
      },
    };

    render(
      <AuthContext.Provider value={makeAuth()}>
        <NotificationBell service={service} />
      </AuthContext.Provider>,
    );

    expect(await screen.findByText('2')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Notificações'));
    expect(screen.getByText('Nova resposta no forum')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Nova resposta no forum'));
    await waitFor(() => expect(readIds).toEqual(['n1']));
    expect(screen.getByText('1')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Notificações'));
    fireEvent.click(screen.getByRole('button', { name: /Marcar todas/i }));
    await waitFor(() => expect(markedAll).toBe(1));
  });

  it('Habits helpers, DayCheckbox, StreakBadge and HabitForm handle states cleanly', () => {
    const now = new Date(2026, 2, 10); // 2026-03-10
    expect(dateKey(2026, 2, 10)).toBe('2026-03-10');
    const days = buildDays(now);
    expect(days).toHaveLength(31);
    expect(days[9].isToday).toBe(true);
    expect(days[10].isFuture).toBe(true);
    expect(isWithinGrace('2026-03-08', 3, now)).toBe(true);
    expect(isWithinGrace('2026-03-01', 3, now)).toBe(false);

    let toggled = 0;
    const patches: Partial<HabitFormState>[] = [];
    const roles: string[] = [];
    let saved = 0;

    render(
      <div>
        <StreakBadge current={0} />
        <StreakBadge current={1} size="xs" />
        <StreakBadge current={5} size="md" />
        <DayCheckbox
          done={false}
          clickable={true}
          future={false}
          today={true}
          busy={false}
          onClick={() => toggled++}
          title="Hoje"
        />
        <DayCheckbox
          done={true}
          clickable={false}
          future={false}
          today={false}
          busy={true}
          onClick={() => {}}
          title="Ocupado"
        />
        <HabitForm
          isEditing={false}
          form={{
            title: 'Terco',
            description: '',
            category: 'oracao',
            required_for_roles: ['admin'],
            order: 1,
            grace_days: 3,
            source: 'course',
          }}
          saving={false}
          onPatch={(p) => patches.push(p)}
          onToggleRole={(r) => roles.push(String(r))}
          onSave={() => saved++}
          onClose={() => {}}
        />
      </div>,
    );

    expect(screen.getByText('1 dia')).toBeInTheDocument();
    expect(screen.getByText('5 dias')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Hoje'));
    expect(toggled).toBe(1);

    fireEvent.change(screen.getByPlaceholderText('Ex.: Santo Terço'), {
      target: { value: 'Lectio Divina' },
    });
    expect(patches).toContainEqual({ title: 'Lectio Divina' });

    fireEvent.click(screen.getByLabelText('missionario'));
    expect(roles).toEqual(['missionario']);

    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    expect(saved).toBe(1);
  });
});
