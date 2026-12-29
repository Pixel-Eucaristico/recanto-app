import { HabitEntity } from '@/domain/habits/entities/Habit';
import { DEFAULT_GRACE_DAYS, HabitStreakEntity } from '@/domain/habits/entities/HabitStreak';
import type { Habit, HabitLog } from '@/domain/habits/types';

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    title: 'Oração diária',
    category: 'oracao',
    required_for_roles: [],
    order: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    created_by: 'u1',
    ...overrides,
  };
}

function makeLog(logDate: string, id = logDate): HabitLog {
  return {
    id,
    habit_id: 'h1',
    user_id: 'u1',
    log_date: logDate,
    logged_at: `${logDate}T08:00:00.000Z`,
  };
}

describe('domain/habits', () => {
  describe('HabitEntity', () => {
    it('validates title and category', () => {
      expect(HabitEntity.validate(makeHabit())).toEqual([]);
      expect(
        HabitEntity.validate(makeHabit({ title: ' ', category: '' as Habit['category'] })),
      ).toEqual(['Título vazio.', 'Categoria vazia.']);
    });

    it('filters habits applicable to role when required_for_roles is set or empty', () => {
      const open = makeHabit({ id: 'open' });
      const missionOnly = makeHabit({ id: 'm', required_for_roles: ['missionario'] });
      expect(HabitEntity.filterByRole([open, missionOnly], 'recantiano').map((h) => h.id)).toEqual([
        'open',
      ]);
      expect(HabitEntity.filterByRole([open, missionOnly], 'missionario').map((h) => h.id)).toEqual(
        ['open', 'm'],
      );
    });
  });

  describe('HabitStreakEntity', () => {
    it('builds date keys and evaluates grace windows', () => {
      expect(DEFAULT_GRACE_DAYS).toBe(3);
      const now = new Date(2026, 4, 10, 15, 0, 0);
      expect(HabitStreakEntity.todayKey(now)).toBe('2026-05-10');
      expect(HabitStreakEntity.daysAgoKey(2, now)).toBe('2026-05-08');
      expect(HabitStreakEntity.graceWindow(2, now)).toEqual([
        '2026-05-10',
        '2026-05-09',
        '2026-05-08',
      ]);
      expect(HabitStreakEntity.isWithinGrace('2026-05-08', 2, now)).toBe(true);
      expect(HabitStreakEntity.isWithinGrace('2026-05-07', 2, now)).toBe(false);
      expect(HabitStreakEntity.isWithinGrace('2026-05-11', 2, now)).toBe(false);
    });

    it('computes empty, active, and broken streaks accurately', () => {
      const now = new Date(2026, 4, 10, 15, 0, 0);
      expect(HabitStreakEntity.compute('h1', [], now)).toEqual({
        habit_id: 'h1',
        current_streak: 0,
        longest_streak: 0,
        days_since_last: Infinity,
      });

      const activeLogs = [
        makeLog('2026-05-10', '1'),
        makeLog('2026-05-10', '1b'), // duplicate same-day log deduplicated
        makeLog('2026-05-09', '2'),
        makeLog('2026-05-08', '3'),
        makeLog('2026-05-01', '4'),
        makeLog('2026-04-30', '5'),
      ];
      expect(HabitStreakEntity.compute('h1', activeLogs, now)).toEqual({
        habit_id: 'h1',
        current_streak: 3,
        longest_streak: 3,
        days_since_last: 0,
        last_log_date: '2026-05-10',
      });

      // Gap > 1 day from today resets current_streak to 0 while keeping longest_streak
      const staleLogs = [makeLog('2026-05-06'), makeLog('2026-05-05'), makeLog('2026-05-04')];
      expect(HabitStreakEntity.compute('h1', staleLogs, now)).toEqual({
        habit_id: 'h1',
        current_streak: 0,
        longest_streak: 3,
        days_since_last: 4,
        last_log_date: '2026-05-06',
      });
    });
  });
});
