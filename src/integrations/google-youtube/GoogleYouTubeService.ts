/**
 * Google YouTube Integration Service
 * Handles OAuth, listing user's videos, and resumable upload.
 */

import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { env } from '@/config/env';
import {
  cleanEnvVar,
  resolveGoogleCallbackUri,
} from '@/integrations/google-calendar/GoogleCalendarService.core';
import {
  GoogleYouTubeServiceCore,
  type YouTubeTokens,
  type YouTubeUploadInput,
  type YouTubeVideoSummary,
} from './GoogleYouTubeService.core';

export type { YouTubeTokens, YouTubeUploadInput, YouTubeVideoSummary };

const TOKENS_COLLECTION = 'google_youtube_tokens';

export class GoogleYouTubeService {
  private readonly core: GoogleYouTubeServiceCore;

  constructor() {
    const oauth2Client = new google.auth.OAuth2(
      cleanEnvVar(process.env.GOOGLE_CLIENT_ID),
      cleanEnvVar(process.env.GOOGLE_CLIENT_SECRET),
      resolveGoogleCallbackUri(env),
    );

    this.core = new GoogleYouTubeServiceCore(
      oauth2Client,
      (client) => {
        const youtube = google.youtube({ version: 'v3', auth: client as unknown as OAuth2Client });
        return {
          getUploadsPlaylistId: async () => {
            const res = await youtube.channels.list({ part: ['contentDetails'], mine: true });
            return res.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads ?? undefined;
          },
          listPlaylistVideoIds: async (playlistId, maxResults) => {
            const itemsRes = await youtube.playlistItems.list({
              part: ['contentDetails', 'snippet'],
              playlistId,
              maxResults,
            });
            return (itemsRes.data.items ?? [])
              .map((i) => i.contentDetails?.videoId)
              .filter((v): v is string => !!v);
          },
          listVideosByIds: async (ids, maxResults) => {
            const res = await youtube.videos.list({
              part: ['snippet', 'contentDetails', 'status'],
              id: ids,
              maxResults,
            });
            return res.data.items ?? [];
          },
          insertVideo: async ({ snippet, status, media }) => {
            const res = await youtube.videos.insert({
              part: ['snippet', 'status'],
              requestBody: { snippet, status },
              media,
            });
            return res.data;
          },
        };
      },
      async () => {
        const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
        return {
          saveTokens: async (userId, tokens) => {
            await firestore.collection(TOKENS_COLLECTION).doc(userId).set(tokens, { merge: true });
          },
          getTokens: async (userId) => {
            const doc = await firestore.collection(TOKENS_COLLECTION).doc(userId).get();
            return doc.exists ? (doc.data() as YouTubeTokens) : null;
          },
          deleteTokens: async (userId) => {
            await firestore.collection(TOKENS_COLLECTION).doc(userId).delete();
          },
        };
      },
    );
  }

  getAuthUrl(userId: string, returnTo: string): string {
    return this.core.getAuthUrl(userId, returnTo);
  }

  async getTokensFromCode(code: string): Promise<YouTubeTokens> {
    return this.core.getTokensFromCode(code);
  }

  async saveTokens(userId: string, tokens: YouTubeTokens): Promise<void> {
    await this.core.saveTokens(userId, tokens);
  }

  async getTokens(userId: string): Promise<YouTubeTokens | null> {
    return this.core.getTokens(userId);
  }

  async deleteTokens(userId: string): Promise<void> {
    await this.core.deleteTokens(userId);
  }

  async listMyVideos(
    userId: string,
    opts?: { maxResults?: number },
  ): Promise<YouTubeVideoSummary[]> {
    return this.core.listMyVideos(userId, opts);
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
    return this.core.getVideoMetadata(userId, videoId);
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
    return this.core.createResumableSession(userId, input);
  }

  async uploadVideo(userId: string, input: YouTubeUploadInput): Promise<YouTubeVideoSummary> {
    return this.core.uploadVideo(userId, input);
  }
}

export const googleYouTubeService = new GoogleYouTubeService();
