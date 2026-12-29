/**
 * Google Calendar Integration Service
 * Handles bidirectional sync between Google Calendar and Firestore
 */

import { google, calendar_v3 } from 'googleapis';
import {
  GoogleCalendarConfig,
  GoogleCalendarEvent,
  GoogleCalendarTokens,
  SyncResult,
} from '@/types/google-calendar';
import type { Event } from '@/types/firebase-entities';
import {
  GoogleCalendarServiceCore,
  cleanEnvVar,
  resolveGoogleCallbackUri,
  type CalendarApiAdapter,
  type CalendarFirestoreAdapter,
  type CalendarOAuthClientAdapter,
} from './GoogleCalendarService.core';

export interface GoogleCalendarServiceDeps {
  oauth2Client?: CalendarOAuthClientAdapter;
  calendar?: CalendarApiAdapter;
  loadFirestore?: () => Promise<CalendarFirestoreAdapter>;
}

export class GoogleCalendarService {
  private readonly core: GoogleCalendarServiceCore;

  constructor(deps: GoogleCalendarServiceDeps = {}) {
    const createDefaultOAuth = () =>
      new google.auth.OAuth2(
        cleanEnvVar(process.env.GOOGLE_CLIENT_ID),
        cleanEnvVar(process.env.GOOGLE_CLIENT_SECRET),
        resolveGoogleCallbackUri({
          GOOGLE_OAUTH_CALLBACK_URL: process.env.GOOGLE_OAUTH_CALLBACK_URL,
          NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
        }),
      );
    const oauth2Client =
      deps.oauth2Client ?? (createDefaultOAuth() as unknown as CalendarOAuthClientAdapter);
    const calendarApi =
      deps.calendar ??
      (() => {
        const cal = google.calendar({
          version: 'v3',
          auth: oauth2Client as unknown as InstanceType<typeof google.auth.OAuth2>,
        });
        return {
          listCalendars: () => cal.calendarList.list(),
          insertCalendar: (requestBody) => cal.calendars.insert({ requestBody }),
          listEvents: (params) => cal.events.list(params),
          insertEvent: ({ calendarId, requestBody }) =>
            cal.events.insert({
              calendarId,
              requestBody: requestBody as calendar_v3.Schema$Event,
            }),
          updateEvent: async ({ calendarId, eventId, requestBody }) => {
            await cal.events.update({
              calendarId,
              eventId,
              requestBody: requestBody as calendar_v3.Schema$Event,
            });
          },
          deleteEvent: async ({ calendarId, eventId }) => {
            await cal.events.delete({ calendarId, eventId });
          },
          watchEvents: ({ calendarId, requestBody }) =>
            cal.events.watch({ calendarId, requestBody }),
          stopChannel: async ({ requestBody }) => {
            await cal.channels.stop({ requestBody });
          },
        } satisfies CalendarApiAdapter;
      })();

    this.core = new GoogleCalendarServiceCore(
      oauth2Client,
      calendarApi,
      deps.loadFirestore ??
        (async () => {
          const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
          return {
            saveConfig: async (userId, config) => {
              await firestore.collection('google_calendar_configs').doc(userId).set(config, {
                merge: true,
              });
            },
            deleteConfig: async (userId) => {
              await firestore.collection('google_calendar_configs').doc(userId).delete();
            },
            getConfig: async (userId) => {
              const doc = await firestore.collection('google_calendar_configs').doc(userId).get();
              return doc.exists ? (doc.data() as GoogleCalendarConfig) : null;
            },
            listSyncedEvents: async () => {
              const snapshot = await firestore
                .collection('events')
                .where('google_calendar_id', '!=', null)
                .get();
              return snapshot.docs.map((doc) => ({
                id: doc.id,
                ...(doc.data() as Partial<Event>),
              }));
            },
            updateEventDoc: async (eventId, data) => {
              await firestore.collection('events').doc(eventId).update(data);
            },
            addEventDoc: async (data) => {
              const docRef = await firestore.collection('events').add(data);
              return { id: docRef.id };
            },
          };
        }),
    );
  }

  getAuthUrl(
    userId: string,
    returnTo: string = '/app/dashboard/schedule?step=select_calendar',
  ): string {
    return this.core.getAuthUrl(userId, returnTo);
  }

  async getTokensFromCode(code: string): Promise<GoogleCalendarTokens> {
    return this.core.getTokensFromCode(code);
  }

  setCredentials(tokens: GoogleCalendarTokens) {
    this.core.setCredentials(tokens);
  }

  async refreshAccessToken(refreshToken: string): Promise<GoogleCalendarTokens> {
    return this.core.refreshAccessToken(refreshToken);
  }

  async saveConfig(userId: string, config: Partial<GoogleCalendarConfig>) {
    await this.core.saveConfig(userId, config);
  }

  async deleteConfig(userId: string): Promise<void> {
    await this.core.deleteConfig(userId);
  }

  async getConfig(userId: string): Promise<GoogleCalendarConfig | null> {
    return this.core.getConfig(userId);
  }

  async listCalendars(
    tokens: GoogleCalendarTokens,
  ): Promise<Array<{ id: string; summary: string; description?: string; primary?: boolean }>> {
    return this.core.listCalendars(tokens);
  }

  async createCustomCalendar(tokens: GoogleCalendarTokens, calendarName: string): Promise<string> {
    return this.core.createCustomCalendar(tokens, calendarName);
  }

  async createRecantoCalendar(tokens: GoogleCalendarTokens): Promise<string> {
    return this.core.createRecantoCalendar(tokens);
  }

  async fetchGoogleCalendarEvents(
    calendarId: string,
    tokens: GoogleCalendarTokens,
  ): Promise<GoogleCalendarEvent[]> {
    return this.core.fetchGoogleCalendarEvents(calendarId, tokens);
  }

  async syncFromGoogleCalendar(userId: string): Promise<SyncResult> {
    return this.core.syncFromGoogleCalendar(userId);
  }

  async createEventInGoogle(event: Event, config: GoogleCalendarConfig): Promise<string> {
    return this.core.createEventInGoogle(event, config);
  }

  async updateEventInGoogle(event: Event, config: GoogleCalendarConfig): Promise<void> {
    await this.core.updateEventInGoogle(event, config);
  }

  async deleteEventFromGoogle(
    googleCalendarId: string,
    config: GoogleCalendarConfig,
  ): Promise<void> {
    await this.core.deleteEventFromGoogle(googleCalendarId, config);
  }

  async setupWebhook(
    userId: string,
    calendarId: string,
    tokens: GoogleCalendarTokens,
  ): Promise<{ channelId: string; resourceId: string; expiration: number }> {
    return this.core.setupWebhook(userId, calendarId, tokens);
  }

  async stopWebhook(channelId: string, resourceId: string): Promise<void> {
    await this.core.stopWebhook(channelId, resourceId);
  }
}

export const googleCalendarService = new GoogleCalendarService();
