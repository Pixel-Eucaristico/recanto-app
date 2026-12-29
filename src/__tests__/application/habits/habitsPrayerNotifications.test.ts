import { HabitService, type HabitServiceDeps } from '@/application/habits/HabitService.core';
import {
  NotificationService,
  type NotificationRepo,
  type NotifyInput,
} from '@/application/notifications/NotificationService.core';
import { PrayerService } from '@/application/prayer/PrayerService.core';
import { HabitStreakEntity } from '@/domain/habits/entities/HabitStreak';
import type { Habit, HabitLog } from '@/domain/habits/types';
import type { LessonProgress } from '@/domain/formation/types';
import type { Notification } from '@/domain/notifications/types';
import type { PrayerIntention } from '@/domain/prayer/types';

describe('application/notifications/NotificationService', () => {
  it('creates, fans out, lists, and marks notifications as read', async () => {
    const items: Notification[] = [];
    let seq = 1;
    const repo: NotificationRepo = {
      async create(data) {
        const n: Notification = { id: `n-${seq++}`, ...data };
        items.push(n);
        return n;
      },
      async findByUser(userId, limit = 10) {
        return items.filter((n) => n.user_id === userId).slice(0, limit);
      },
      async findUnreadByUser(userId) {
        return items.filter((n) => n.user_id === userId && !n.read);
      },
      async markRead(id) {
        const target = items.find((n) => n.id === id);
        if (target) target.read = true;
      },
      async markAllRead(userId) {
        items.forEach((n) => {
          if (n.user_id === userId) n.read = true;
        });
      },
    };
    const svc = new NotificationService(repo);

    await svc.notifyMany(['u1', 'u2'], { kind: 'generic', title: 'Aviso' });
    expect(await svc.list('u1')).toHaveLength(1);
    expect(await svc.listUnread('u1')).toHaveLength(1);

    await svc.markRead(items[0].id);
    expect(await svc.listUnread('u1')).toHaveLength(0);

    await svc.notify({ user_id: 'u2', kind: 'generic', title: 'Segundo' });
    expect(await svc.listUnread('u2')).toHaveLength(2);
    await svc.markAllRead('u2');
    expect(await svc.listUnread('u2')).toHaveLength(0);
  });
});

describe('application/prayer/PrayerService', () => {
  it('validates intention creation, prevents double praying, notifies authors, and guards markAnswered', async () => {
    const intentions: PrayerIntention[] = [];
    const logs = new Set<string>();
    const sentNotifications: NotifyInput[] = [];
    let seq = 1;

    const svc = new PrayerService({
      intentions: {
        async listRecent(limit = 20) {
          return intentions.slice(0, limit);
        },
        async listByUser(userId) {
          return intentions.filter((i) => i.created_by === userId);
        },
        async create(data) {
          const item: PrayerIntention = { id: `int-${seq++}`, ...data };
          intentions.push(item);
          return item;
        },
        async get(id) {
          return intentions.find((i) => i.id === id) ?? null;
        },
        async update(id, data) {
          const idx = intentions.findIndex((i) => i.id === id);
          if (idx < 0) return null;
          intentions[idx] = { ...intentions[idx], ...data };
          return intentions[idx];
        },
      },
      logs: {
        async findByUserAndIntention(userId, intentionId) {
          const key = `${userId}:${intentionId}`;
          return logs.has(key)
            ? { id: key, user_id: userId, intention_id: intentionId, prayed_at: '2026-01-01' }
            : null;
        },
        async create(data) {
          const key = `${data.user_id}:${data.intention_id}`;
          logs.add(key);
          return { id: key, ...data };
        },
      },
      getUser: async (uid) => (uid === 'u1' ? { name: 'Maria' } : { email: 'joao@test.dev' }),
      notify: async (input) => {
        sentNotifications.push(input);
      },
    });

    await expect(svc.create({ user_id: 'u1', body: '  ', kind: 'pessoal' })).rejects.toThrow(
      'Intenção vazia',
    );

    const i1 = await svc.create({
      user_id: 'u1',
      body: 'Pela paz das famílias',
      kind: 'pessoal',
    });
    expect(i1.created_by_name).toBe('Maria');

    const i2 = await svc.create({
      user_id: 'u2',
      body: 'Agradecimento',
      kind: 'agradecimento',
      anonymous: true,
    });
    expect(i2.created_by_name).toBe('joao@test.dev');
    expect(await svc.list()).toHaveLength(2);
    expect(await svc.listMine('u1')).toHaveLength(1);

    // Self pray does not notify
    const selfPray = await svc.pray('u1', i1.id);
    expect(selfPray.alreadyPrayed).toBe(false);
    expect(selfPray.intention?.prayed_count).toBe(1);
    expect(sentNotifications).toHaveLength(0);

    // Other user praying notifies author
    const otherPray = await svc.pray('u2', i1.id);
    expect(otherPray.alreadyPrayed).toBe(false);
    expect(otherPray.intention?.prayed_count).toBe(2);
    expect(sentNotifications).toHaveLength(1);
    expect(sentNotifications[0].user_id).toBe('u1');

    // Duplicate pray is idempotent
    const dupPray = await svc.pray('u2', i1.id);
    expect(dupPray.alreadyPrayed).toBe(true);
    expect(await svc.hasUserPrayed('u2', i1.id)).toBe(true);

    // Missing intention returns null
    expect(await svc.pray('u2', 'missing-int')).toEqual({ alreadyPrayed: false, intention: null });

    await expect(svc.markAnswered(i1.id, 'u2')).rejects.toThrow('Apenas o autor');
    const answered = await svc.markAnswered(i1.id, 'u1');
    expect(answered?.answered).toBe(true);
  });
});

describe('application/habits/HabitService', () => {
  function setup() {
    const habits: Habit[] = [];
    const logs: HabitLog[] = [];
    const progresses: LessonProgress[] = [];
    let seq = 1;

    const deps: HabitServiceDeps = {
      habits: {
        async listAll() {
          return [...habits];
        },
        async update(id, data) {
          const idx = habits.findIndex((h) => h.id === id);
          if (idx < 0) return null;
          habits[idx] = { ...habits[idx], ...data };
          return habits[idx];
        },
        async create(data) {
          const h: Habit = { id: `hab-${seq++}`, ...data };
          habits.push(h);
          return h;
        },
        async delete(id) {
          const idx = habits.findIndex((h) => h.id === id);
          if (idx >= 0) habits.splice(idx, 1);
        },
        async get(id) {
          return habits.find((h) => h.id === id) ?? null;
        },
        async findCommunity() {
          return habits.filter((h) => h.source === 'community');
        },
        async findByCourse(courseId) {
          return habits.filter((h) => h.source === 'course' && h.course_id === courseId);
        },
        async findByOwner(userId) {
          return habits.filter((h) => h.source === 'user' && h.owner_user_id === userId);
        },
      },
      logs: {
        async log(habitId, userId, dateKey) {
          const existing = logs.find(
            (l) => l.habit_id === habitId && l.user_id === userId && l.log_date === dateKey,
          );
          if (existing) return existing;
          const entry: HabitLog = {
            id: `hl-${seq++}`,
            habit_id: habitId,
            user_id: userId,
            log_date: dateKey,
            logged_at: new Date().toISOString(),
          };
          logs.push(entry);
          return entry;
        },
        async unlog(habitId, userId, dateKey) {
          const idx = logs.findIndex(
            (l) => l.habit_id === habitId && l.user_id === userId && l.log_date === dateKey,
          );
          if (idx >= 0) logs.splice(idx, 1);
        },
        async checkLogged(habitId, userId, dateKey) {
          return logs.some(
            (l) => l.habit_id === habitId && l.user_id === userId && l.log_date === dateKey,
          );
        },
        async findByUserAndHabit(userId, habitId) {
          return logs.filter((l) => l.user_id === userId && l.habit_id === habitId);
        },
      },
      progress: {
        async findByUser(userId) {
          return progresses.filter((p) => p.user_id === userId);
        },
      },
    };
    return { svc: new HabitService(deps), habits, progresses };
  }

  it('validates, CRUDs, logs within grace window, computes streaks/scopes/gates', async () => {
    const { svc, habits, progresses } = setup();

    await expect(
      svc.saveHabit({
        title: 'Terço',
        category: 'oracao',
        required_for_roles: [],
        grace_days: -1,
        created_by: 'u1',
      }),
    ).rejects.toThrow('negativa');
    await expect(
      svc.saveHabit({
        title: '  ',
        category: 'oracao',
        required_for_roles: [],
        created_by: 'u1',
      }),
    ).rejects.toThrow();
    await expect(
      svc.saveHabit({
        id: 'missing',
        title: 'Válido',
        category: 'oracao',
        required_for_roles: [],
        created_by: 'u1',
      }),
    ).rejects.toThrow('Hábito não encontrado');

    const comm = await svc.saveHabit({
      title: 'Terço Diário',
      category: 'oracao',
      required_for_roles: ['recantiano'],
      source: 'community',
      grace_days: 3,
      created_by: 'admin',
    });
    const edited = await svc.saveHabit({
      id: comm.id,
      title: 'Terço Santo',
      category: 'oracao',
      required_for_roles: ['recantiano'],
      source: 'community',
      created_by: 'admin',
    });
    expect(edited.title).toBe('Terço Santo');
    expect(await svc.listAll()).toHaveLength(1);
    expect(await svc.listForRole('recantiano')).toHaveLength(1);

    const today = HabitStreakEntity.todayKey();
    await expect(svc.logDate('missing', 'u1', today)).rejects.toThrow('Hábito não encontrado');
    await expect(svc.logDate(comm.id, 'u1', '2020-01-01')).rejects.toThrow('Fora da janela');
    await expect(svc.unlogDate('missing', 'u1', today)).rejects.toThrow('Hábito não encontrado');
    await expect(svc.unlogDate(comm.id, 'u1', '2020-01-01')).rejects.toThrow('Fora da janela');

    await svc.logDate(comm.id, 'u1');
    expect(await svc.isLogged(comm.id, 'u1')).toBe(true);
    const streaks = await svc.getStreaksForUser('u1', 'recantiano');
    expect(streaks[0].loggedDays.has(today)).toBe(true);

    await svc.unlogDate(comm.id, 'u1');
    expect(await svc.isLogged(comm.id, 'u1')).toBe(false);

    // Course habit with duration window & completion gate
    const courseHabit = await svc.saveHabit({
      title: 'Leitura 10d',
      category: 'estudo',
      required_for_roles: [],
      source: 'course',
      course_id: 'track-1',
      duration_days: 10,
      required_completion_percent: 10,
      created_by: 'admin',
    });
    // Align created_at slightly in past so today's date (UTC midnight) sits inside [created_at, endDate]
    const habIdx = habits.findIndex((h) => h.id === courseHabit.id);
    habits[habIdx].created_at = new Date(Date.now() - 2 * 86_400_000).toISOString();

    expect(await svc.getCompletionPercent('missing', 'u1')).toBe(0);
    expect(await svc.getCompletionPercent(comm.id, 'u1')).toBe(100);
    expect(await svc.getCompletionPercent(courseHabit.id, 'u1')).toBe(0);
    expect(await svc.meetsCompletionGate('missing', 'u1')).toBe(true);
    expect(await svc.meetsCompletionGate(comm.id, 'u1')).toBe(true);
    expect(await svc.meetsCompletionGate(courseHabit.id, 'u1')).toBe(false);

    await svc.logDate(courseHabit.id, 'u1', today);
    expect(await svc.getCompletionPercent(courseHabit.id, 'u1')).toBe(10);
    expect(await svc.meetsCompletionGate(courseHabit.id, 'u1')).toBe(true);

    // Scoped listing
    await svc.saveHabit({
      title: 'Meu Hábito',
      category: 'disciplina',
      required_for_roles: [],
      source: 'user',
      owner_user_id: 'u1',
      created_by: 'u1',
    });
    progresses.push({
      id: 'p1',
      user_id: 'u1',
      lesson_id: 'l1',
      module_id: 'm1',
      track_id: 'track-1',
      status: 'in_progress',
      video_watch_percent: 0,
      video_watch_seconds: 0,
      video_last_position_seconds: 0,
      reflection_submitted: false,
      quiz_passed: false,
      forum_post_made: false,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    });

    expect((await svc.listForUserScoped('u1', 'recantiano', 'community')).map((h) => h.id)).toEqual(
      [comm.id],
    );
    expect(await svc.listForUserScoped('u1', 'recantiano', 'course')).toEqual([]);
    expect(
      (await svc.listForUserScoped('u1', 'recantiano', 'course', 'track-1')).map((h) => h.id),
    ).toEqual([courseHabit.id]);
    expect((await svc.listForUserScoped('u1', 'recantiano', 'mine')).map((h) => h.title)).toEqual([
      'Meu Hábito',
    ]);
    expect(await svc.listForUserScoped('u1', 'recantiano', 'all')).toHaveLength(3);

    await svc.deleteHabit(comm.id);
    expect(await svc.listAll()).toHaveLength(2);
  });
});
