import { Readable } from 'stream';
import type { Credentials } from 'google-auth-library';
import type { youtube_v3 } from 'googleapis';
import { encodeState } from '@/integrations/google/oauthState';

export type YouTubeTokens = Credentials;

export interface YouTubeVideoSummary {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  publishedAt: string;
  durationSeconds: number;
  privacyStatus: 'public' | 'unlisted' | 'private' | string;
  url: string;
  embedUrl: string;
}

export interface YouTubeUploadInput {
  body: Buffer | Readable;
  mimeType: string;
  title: string;
  description?: string;
  privacy?: 'public' | 'unlisted' | 'private';
  tags?: string[];
}

export interface YouTubeOAuthClientAdapter {
  generateAuthUrl(opts: {
    access_type: string;
    scope: string[];
    prompt: string;
    state: string;
  }): string;
  getToken(code: string): Promise<{ tokens: unknown }>;
  setCredentials(tokens: YouTubeTokens): void;
  refreshAccessToken(): Promise<{ credentials: unknown }>;
}

export interface YouTubeTokenStore {
  saveTokens(
    userId: string,
    tokens: YouTubeTokens & { userId: string; updatedAt: string },
  ): Promise<void>;
  getTokens(userId: string): Promise<YouTubeTokens | null>;
  deleteTokens(userId: string): Promise<void>;
}

export interface YouTubeApiAdapter {
  getUploadsPlaylistId(): Promise<string | undefined>;
  listPlaylistVideoIds(playlistId: string, maxResults: number): Promise<string[]>;
  listVideosByIds(ids: string[], maxResults: number): Promise<youtube_v3.Schema$Video[]>;
  insertVideo(params: {
    snippet: { title: string; description: string; tags?: string[] };
    status: { privacyStatus: string; selfDeclaredMadeForKids: boolean };
    media: { mimeType: string; body: Readable };
  }): Promise<youtube_v3.Schema$Video>;
}

export function parseIso8601Duration(iso: string): number {
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  const h = Number(match[1] ?? 0);
  const m = Number(match[2] ?? 0);
  const s = Number(match[3] ?? 0);
  return h * 3600 + m * 60 + s;
}

export class GoogleYouTubeServiceCore {
  constructor(
    private readonly oauth2Client: YouTubeOAuthClientAdapter,
    private readonly createYouTubeApi: (client: YouTubeOAuthClientAdapter) => YouTubeApiAdapter,
    private readonly loadTokenStore: () => Promise<YouTubeTokenStore>,
    private readonly fetchFn: typeof fetch = (...args) => fetch(...args),
    private readonly nowMs: () => number = () => Date.now(),
  ) {}

  getAuthUrl(userId: string, returnTo: string): string {
    const scopes = [
      'https://www.googleapis.com/auth/youtube.readonly',
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube',
    ];
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent',
      state: encodeState({ integration: 'youtube', uid: userId, returnTo }),
    });
  }

  async getTokensFromCode(code: string): Promise<YouTubeTokens> {
    const { tokens } = await this.oauth2Client.getToken(code);
    return tokens as YouTubeTokens;
  }

  async saveTokens(userId: string, tokens: YouTubeTokens): Promise<void> {
    const store = await this.loadTokenStore();
    await store.saveTokens(userId, {
      ...tokens,
      userId,
      updatedAt: new Date(this.nowMs()).toISOString(),
    });
  }

  async getTokens(userId: string): Promise<YouTubeTokens | null> {
    const store = await this.loadTokenStore();
    return store.getTokens(userId);
  }

  async deleteTokens(userId: string): Promise<void> {
    const store = await this.loadTokenStore();
    await store.deleteTokens(userId);
  }

  private async authedClient(
    userId: string,
  ): Promise<{ client: YouTubeOAuthClientAdapter; tokens: YouTubeTokens }> {
    const tokens = await this.getTokens(userId);
    if (!tokens) throw new Error('YouTube não conectado para este usuário.');

    this.oauth2Client.setCredentials(tokens);

    if (tokens.expiry_date && tokens.expiry_date < this.nowMs() + 60_000) {
      if (!tokens.refresh_token) throw new Error('Refresh token ausente — reconecte o YouTube.');
      const { credentials } = await this.oauth2Client.refreshAccessToken();
      const merged: YouTubeTokens = { ...tokens, ...(credentials as YouTubeTokens) };
      await this.saveTokens(userId, merged);
      this.oauth2Client.setCredentials(merged);
      return { client: this.oauth2Client, tokens: merged };
    }

    return { client: this.oauth2Client, tokens };
  }

  async listMyVideos(
    userId: string,
    opts?: { maxResults?: number },
  ): Promise<YouTubeVideoSummary[]> {
    const { client } = await this.authedClient(userId);
    const youtube = this.createYouTubeApi(client);

    const uploadsId = await youtube.getUploadsPlaylistId();
    if (!uploadsId) return [];

    const videoIds = await youtube.listPlaylistVideoIds(uploadsId, opts?.maxResults ?? 50);
    if (videoIds.length === 0) return [];

    const videos = await youtube.listVideosByIds(videoIds, 50);

    return videos
      .filter((v) => {
        const privacy = v.status?.privacyStatus;
        return privacy === 'public' || privacy === 'unlisted';
      })
      .map((v) => ({
        id: v.id ?? '',
        title: v.snippet?.title ?? '(sem título)',
        description: v.snippet?.description ?? '',
        thumbnail: v.snippet?.thumbnails?.medium?.url ?? v.snippet?.thumbnails?.default?.url ?? '',
        publishedAt: v.snippet?.publishedAt ?? '',
        durationSeconds: parseIso8601Duration(v.contentDetails?.duration ?? 'PT0S'),
        privacyStatus: v.status?.privacyStatus ?? 'unlisted',
        url: `https://www.youtube.com/watch?v=${v.id}`,
        embedUrl: `https://www.youtube.com/embed/${v.id}`,
      }));
  }

  async getVideoMetadata(
    userId: string,
    videoId: string,
  ): Promise<{
    id: string;
    title: string;
    durationSeconds: number;
    privacyStatus: string;
  } | null> {
    const { client } = await this.authedClient(userId);
    const youtube = this.createYouTubeApi(client);
    const videos = await youtube.listVideosByIds([videoId], 1);
    const v = videos[0];
    if (!v) return null;

    return {
      id: v.id ?? videoId,
      title: v.snippet?.title ?? '',
      durationSeconds: parseIso8601Duration(v.contentDetails?.duration ?? 'PT0S'),
      privacyStatus: v.status?.privacyStatus ?? 'unknown',
    };
  }

  async createResumableSession(
    userId: string,
    input: {
      title: string;
      description?: string;
      fileSize: number;
      mimeType: string;
      privacy?: 'public' | 'unlisted' | 'private';
      tags?: string[];
    },
  ): Promise<string> {
    const { tokens } = await this.authedClient(userId);
    const accessToken = tokens.access_token;
    if (!accessToken) throw new Error('Access token ausente');

    const metadata = {
      snippet: {
        title: input.title,
        description: input.description ?? '',
        tags: input.tags,
      },
      status: {
        privacyStatus: input.privacy ?? 'unlisted',
        selfDeclaredMadeForKids: false,
      },
    };

    const res = await this.fetchFn(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,contentDetails',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Length': String(input.fileSize),
          'X-Upload-Content-Type': input.mimeType,
        },
        body: JSON.stringify(metadata),
      },
    );

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Falha ao criar sessão YouTube: ${res.status} ${text}`);
    }

    const uploadUrl = res.headers.get('location');
    if (!uploadUrl) throw new Error('YouTube não retornou URL da sessão de upload.');
    return uploadUrl;
  }

  async uploadVideo(userId: string, input: YouTubeUploadInput): Promise<YouTubeVideoSummary> {
    const { client } = await this.authedClient(userId);
    const youtube = this.createYouTubeApi(client);
    const body = input.body instanceof Readable ? input.body : Readable.from(input.body);

    const v = await youtube.insertVideo({
      snippet: {
        title: input.title,
        description: input.description ?? '',
        tags: input.tags,
      },
      status: {
        privacyStatus: input.privacy ?? 'unlisted',
        selfDeclaredMadeForKids: false,
      },
      media: {
        mimeType: input.mimeType,
        body,
      },
    });

    return {
      id: v.id ?? '',
      title: v.snippet?.title ?? input.title,
      description: v.snippet?.description ?? '',
      thumbnail: v.snippet?.thumbnails?.medium?.url ?? '',
      publishedAt: v.snippet?.publishedAt ?? new Date(this.nowMs()).toISOString(),
      durationSeconds: parseIso8601Duration(v.contentDetails?.duration ?? 'PT0S'),
      privacyStatus: v.status?.privacyStatus ?? 'unlisted',
      url: `https://www.youtube.com/watch?v=${v.id}`,
      embedUrl: `https://www.youtube.com/embed/${v.id}`,
    };
  }
}
