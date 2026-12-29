import { getDefaultHomePage, resolveHomePage } from '@/lib/cms-helpers.core';
import type { CMSPage } from '@/types/cms-types';

describe('lib/cms-helpers.core', () => {
  it('builds a valid default home page in memory', () => {
    const page = getDefaultHomePage();
    expect(page.id).toBe('default-home');
    expect(page.slug).toBe('/');
    expect(page.is_published).toBe(true);
    expect(page.blocks.map((b) => b.modId)).toEqual([
      'HeroMission',
      'EventsSection',
      'Testimonials',
    ]);
  });

  it('returns the persisted home page when found', async () => {
    const stored: CMSPage = {
      id: 'cms-home',
      title: 'Custom Home',
      slug: '/',
      blocks: [],
      is_published: true,
      created_at: '2026-01-01T00:00:00.000Z',
    };

    const result = await resolveHomePage(async () => stored);
    expect(result).toBe(stored);
  });

  it('falls back to default home page when fetcher returns null or throws', async () => {
    const fromNull = await resolveHomePage(async () => null);
    expect(fromNull.id).toBe('default-home');

    const origError = console.error;
    console.error = () => {};
    try {
      const fromError = await resolveHomePage(async () => {
        throw new Error('Firestore offline');
      });
      expect(fromError.id).toBe('default-home');
    } finally {
      console.error = origError;
    }
  });
});
