/** @jest-environment node */

import { Readable } from 'stream';
import { ContentPageServerService } from '@/services/firebase/ContentPageService.server';
import { AcompanhamentoService } from '@/services/firebase/AcompanhamentoService';
import { GoogleYouTubeService } from '@/integrations/google-youtube/GoogleYouTubeService';
import type { CMSPage } from '@/types/cms-types';
import type { AcompanhamentoRecantiano } from '@/types/firebase-entities';
import type { YouTubeTokens } from '@/integrations/google-youtube/GoogleYouTubeService.core';

describe('Wave 11 push past 80% Node — server DI services (YouTube, Acompanhamento, ContentPageServer)', () => {
  it('exercises ContentPageServerService via injected store', async () => {
    const samplePage: CMSPage = {
      id: 'pg-1',
      slug: '/missao',
      title: 'Missão',
      description: 'Desc',
      is_published: true,
      show_in_menu: true,
      blocks: [],
      created_at: '',
      updated_at: '',
    };
    const svc = new ContentPageServerService({
      queryBySlug: async (slug) => (slug === '/missao' ? samplePage : null),
      queryPublished: async () => [samplePage],
      getById: async (id) => (id === 'pg-1' ? samplePage : null),
    });

    expect((await svc.getBySlug('/missao'))?.id).toBe('pg-1');
    expect(await svc.listPublished()).toHaveLength(1);
    expect((await svc.getById('pg-1'))?.slug).toBe('/missao');
  });

  it('exercises AcompanhamentoService via injected ops and ordered query adapters', async () => {
    const row: AcompanhamentoRecantiano = {
      id: 'ac-1',
      recantiano_id: 'rec-1',
      missionario_id: 'mis-1',
      date: '2026-12-01',
      tipo: 'encontro',
      progresso: 'iniciante',
      observacoes: 'Em paz',
      created_at: '2026-12-01T00:00:00Z',
    };
    const svc = new AcompanhamentoService({
      ops: {
        getAll: async () => [row],
        getById: async () => row,
        create: async () => row,
        set: async () => row,
        update: async () => row,
        delete: async () => {},
        queryByField: async () => [row],
        queryOrdered: async () => [row],
      } as never,
      queryOrderedByRecantiano: async () => [row],
      queryOrderedByMissionario: async () => [row],
    });

    expect(await svc.getByRecantiano('rec-1')).toHaveLength(1);
    expect(await svc.getByMissionario('mis-1')).toHaveLength(1);
    expect((await svc.getLastAcompanhamento('rec-1'))?.id).toBe('ac-1');
    expect(await svc.getByTipo('encontro')).toHaveLength(1);
    expect(await svc.getByProgresso('iniciante')).toHaveLength(1);
  });

  it('exercises GoogleYouTubeService via injected OAuth, API and token store adapters', async () => {
    let saved: (YouTubeTokens & { userId: string; updatedAt: string }) | null = null;
    const svc = new GoogleYouTubeService({
      oauth2Client: {
        generateAuthUrl: (opts) => `https://accounts.google.com/auth?state=${opts.state}`,
        getToken: async () => ({
          tokens: {
            access_token: 'yt-access',
            refresh_token: 'yt-refresh',
            expiry_date: Date.now() + 3600_000,
          },
        }),
        setCredentials: () => {},
        refreshAccessToken: async () => ({
          credentials: { access_token: 'yt-access-2', expiry_date: Date.now() + 3600_000 },
        }),
      },
      createYouTubeApi: () => ({
        getUploadsPlaylistId: async () => 'PL-uploads',
        listPlaylistVideoIds: async () => ['vid-1'],
        listVideosByIds: async () => [
          {
            id: 'vid-1',
            snippet: {
              title: 'Homilia',
              description: 'Desc',
              publishedAt: '2026-12-01T10:00:00Z',
              thumbnails: { medium: { url: 'https://img.youtube.com/vi/vid-1/mqdefault.jpg' } },
            },
            contentDetails: { duration: 'PT2M30S' },
            status: { privacyStatus: 'unlisted' },
          },
        ],
        insertVideo: async ({ snippet }) => ({
          id: 'vid-uploaded',
          snippet: { title: snippet.title, description: snippet.description },
          contentDetails: { duration: 'PT1M0S' },
          status: { privacyStatus: 'unlisted' },
        }),
      }),
      loadTokenStore: async () => ({
        saveTokens: async (_uid, tokens) => {
          saved = tokens;
        },
        getTokens: async () =>
          saved ?? {
            access_token: 'yt-access',
            refresh_token: 'yt-refresh',
            expiry_date: Date.now() + 3600_000,
          },
        deleteTokens: async () => {
          saved = null;
        },
      }),
    });

    expect(svc.getAuthUrl('u1', '/app/dashboard')).toContain('https://accounts.google.com/auth');
    const tokens = await svc.getTokensFromCode('code-123');
    expect(tokens.access_token).toBe('yt-access');
    await svc.saveTokens('u1', tokens);
    expect((await svc.getTokens('u1'))?.access_token).toBe('yt-access');
    expect(await svc.listMyVideos('u1', { maxResults: 5 })).toHaveLength(1);
    expect((await svc.getVideoMetadata('u1', 'vid-1'))?.durationSeconds).toBe(150);

    const uploaded = await svc.uploadVideo('u1', {
      body: Readable.from(['video-bytes']),
      mimeType: 'video/mp4',
      title: 'Aula Upload',
    });
    expect(uploaded.id).toBe('vid-uploaded');

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({
        ok: true,
        headers: new Headers({ location: 'https://upload.youtube.com/session/abc' }),
        text: async () => '',
      }) as Response) as typeof fetch;
    try {
      const sessionUrl = await svc.createResumableSession('u1', {
        title: 'Aula Resumable',
        fileSize: 1024,
        mimeType: 'video/mp4',
      });
      expect(sessionUrl).toBe('https://upload.youtube.com/session/abc');
    } finally {
      globalThis.fetch = origFetch;
    }

    await svc.deleteTokens('u1');
    expect(saved).toBeNull();
  });
});
