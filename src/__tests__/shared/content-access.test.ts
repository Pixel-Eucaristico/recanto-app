import { evaluateAccess } from '@/shared/content-access/accessGate';
import {
  AGE_RATINGS,
  computeAge,
  getAgeRatingInfo,
  meetsAgeRequirement,
} from '@/shared/content-access/ageRating';
import { filterAccessibleContent } from '@/shared/content-access/filters';
import type { AgeRating } from '@/shared/types/content-access';

describe('shared/content-access/ageRating', () => {
  it('returns rating info for all valid ratings and throws on invalid ones', () => {
    expect(AGE_RATINGS).toHaveLength(6);
    expect(getAgeRatingInfo('14').minAge).toBe(14);
    expect(() => getAgeRatingInfo('99' as AgeRating)).toThrow('Unknown age rating');
  });

  it('computes calendar age accurately and checks age requirements', () => {
    const refDate = new Date('2026-06-15T12:00:00Z');
    expect(computeAge('2008-06-15T12:00:00Z', refDate)).toBe(18);
    expect(computeAge('2008-06-16T12:00:00Z', refDate)).toBe(17);
    expect(computeAge('2008-07-01T12:00:00Z', refDate)).toBe(17);
    expect(computeAge('not-a-date', refDate)).toBeNaN();

    expect(meetsAgeRequirement(undefined, 'L')).toBe(true);
    expect(meetsAgeRequirement(undefined, '10')).toBe(false);
    expect(meetsAgeRequirement('invalid-date', '10')).toBe(false);
    expect(meetsAgeRequirement('1990-01-01', '18')).toBe(true);
    expect(meetsAgeRequirement('2020-01-01', '18')).toBe(false);
  });
});

describe('shared/content-access/accessGate & filters', () => {
  const emptyGrants = new Set<string>();

  it('evaluates auth, admin, explicit grants, role requirements, birthdate, and age', () => {
    expect(
      evaluateAccess({ id: 'c1', required_roles: [], age_rating: 'L' }, null, emptyGrants),
    ).toEqual({
      allowed: false,
      reason: 'not_authenticated',
    });

    expect(
      evaluateAccess(
        { id: 'c1', required_roles: ['missionario'], age_rating: '18' },
        { uid: 'u1', role: 'admin' },
        emptyGrants,
      ),
    ).toEqual({ allowed: true });

    expect(
      evaluateAccess(
        { id: 'c1', required_roles: ['missionario'], age_rating: '18' },
        { uid: 'u2', role: 'recantiano' },
        new Set(['c1']),
      ),
    ).toEqual({ allowed: true });

    expect(
      evaluateAccess(
        { id: 'c1', required_roles: ['missionario'], age_rating: 'L' },
        { uid: 'u2', role: 'recantiano' },
        emptyGrants,
      ),
    ).toEqual({ allowed: false, reason: 'role' });

    expect(
      evaluateAccess(
        { id: 'c1', required_roles: ['missionario'], age_rating: 'L' },
        { uid: 'u2', role: null },
        emptyGrants,
      ),
    ).toEqual({ allowed: false, reason: 'role' });

    expect(
      evaluateAccess(
        { id: 'c1', required_roles: [], age_rating: '14' },
        { uid: 'u2', role: 'recantiano' },
        emptyGrants,
      ),
    ).toEqual({ allowed: false, reason: 'no_birthdate', minAge: 14 });

    expect(
      evaluateAccess(
        { id: 'c1', required_roles: [], age_rating: '16' },
        { uid: 'u2', role: 'recantiano', birthdate: '2020-01-01' },
        emptyGrants,
      ),
    ).toEqual({ allowed: false, reason: 'age', minAge: 16 });

    expect(
      evaluateAccess(
        { id: 'c1', required_roles: ['recantiano'], age_rating: '12' },
        { uid: 'u2', role: 'recantiano', birthdate: '1995-01-01' },
        emptyGrants,
      ),
    ).toEqual({ allowed: true });
  });

  it('filters accessible items consistently', () => {
    const items = [
      { id: 'open', required_roles: [], age_rating: 'L' as AgeRating },
      { id: 'restricted', required_roles: ['missionario' as const], age_rating: '18' as AgeRating },
      { id: 'granted', required_roles: ['missionario' as const], age_rating: '18' as AgeRating },
    ];
    const visible = filterAccessibleContent(
      items,
      { uid: 'u2', role: 'recantiano' },
      new Set(['granted']),
    );
    expect(visible.map((i) => i.id)).toEqual(['open', 'granted']);
  });
});
