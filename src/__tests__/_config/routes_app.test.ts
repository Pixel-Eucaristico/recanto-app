import { appRoutes } from '@/_config/routes_app';
import { AVAILABLE_FEATURES } from '@/config/permissions';

describe('_config/routes_app', () => {
  it('defines dashboard routes with non-empty names, unique paths, icons, and valid roles', () => {
    expect(appRoutes.length).toBeGreaterThan(0);

    const seenHrefs = new Set<string>();
    const validRoles = new Set([
      'admin',
      'missionario',
      'recantiano',
      'pai',
      'colaborador',
      'benfeitor',
      null,
    ]);

    for (const route of appRoutes) {
      expect(route.name.trim().length).toBeGreaterThan(0);
      expect(route.href.startsWith('/')).toBe(true);
      expect(seenHrefs.has(route.href)).toBe(false);
      seenHrefs.add(route.href);
      expect(route.icon).toBeDefined();
      expect(route.roles.length).toBeGreaterThan(0);
      for (const role of route.roles) {
        expect(validRoles.has(role)).toBe(true);
      }
      if (route.requiredFeature) {
        expect(typeof route.requiredFeature).toBe('string');
        expect(
          AVAILABLE_FEATURES.includes(route.requiredFeature) || route.requiredFeature.includes(':'),
        ).toBe(true);
      }
    }
  });
});
