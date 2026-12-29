import { encodeState } from '@/integrations/google/oauthState';
import type { Event } from '@/types/firebase-entities';
import type {
  GoogleCalendarConfig,
  GoogleCalendarEvent,
  GoogleCalendarTokens,
  SyncResult,
} from '@/types/google-calendar';

export const cleanEnvVar = (value: string | undefined): string =>
  (value || '').replace(/[\r\n]/g, '').trim();

export function resolveGoogleCallbackUri(envVars: {
  GOOGLE_OAUTH_CALLBACK_URL?: string;
  NEXT_PUBLIC_APP_URL?: string;
}): string {
  if (envVars.GOOGLE_OAUTH_CALLBACK_URL) return envVars.GOOGLE_OAUTH_CALLBACK_URL;
  if (envVars.NEXT_PUBLIC_APP_URL) {
    return `${envVars.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/api/google/callback`;
  }
  return 'http://localhost:3000/api/google/callback';
}

export interface GoogleApiErrorShape {
  code?: number | string;
  message?: string;
  response?: {
    status?: number;
    data?: unknown;
  };
}

export function extractGoogleError(error: unknown): GoogleApiErrorShape {
  if (typeof error === 'object' && error !== null) {
    return error as GoogleApiErrorShape;
  }
  return { message: String(error) };
}

export interface CalendarOAuthClientAdapter {
  generateAuthUrl(opts: {
    access_type: string;
    scope: string[];
    prompt: string;
    state: string;
  }): string;
  getToken(code: string): Promise<{ tokens: unknown }>;
  setCredentials(tokens: Partial<GoogleCalendarTokens>): void;
  refreshAccessToken(): Promise<{ credentials: unknown }>;
}

export interface CalendarApiAdapter {
  listCalendars(): Promise<{
    data: {
      items?: Array<{
        id?: string | null;
        summary?: string | null;
        description?: string | null;
        primary?: boolean | null;
      }>;
    };
  }>;
  insertCalendar(requestBody: {
    summary: string;
    description: string;
    timeZone: string;
  }): Promise<{ data: { id?: string | null } }>;
  listEvents(params: {
    calendarId: string;
    timeMin: string;
    maxResults: number;
    singleEvents: boolean;
    orderBy: string;
  }): Promise<{ data: { items?: unknown[] } }>;
  insertEvent(params: {
    calendarId: string;
    requestBody: Partial<GoogleCalendarEvent>;
  }): Promise<{ data: { id?: string | null } }>;
  updateEvent(params: {
    calendarId: string;
    eventId: string;
    requestBody: Partial<GoogleCalendarEvent>;
  }): Promise<void>;
  deleteEvent(params: { calendarId: string; eventId: string }): Promise<void>;
  watchEvents(params: {
    calendarId: string;
    requestBody: { id: string; type: string; address: string };
  }): Promise<{
    data: { id?: string | null; resourceId?: string | null; expiration?: string | null };
  }>;
  stopChannel(params: { requestBody: { id: string; resourceId: string } }): Promise<void>;
}

export interface CalendarFirestoreAdapter {
  saveConfig(
    userId: string,
    config: Partial<GoogleCalendarConfig> & { userId: string; updatedAt: string },
  ): Promise<void>;
  deleteConfig(userId: string): Promise<void>;
  getConfig(userId: string): Promise<GoogleCalendarConfig | null>;
  listSyncedEvents(): Promise<
    Array<Partial<Event> & { id: string; google_calendar_id?: string; updated_at?: string }>
  >;
  updateEventDoc(eventId: string, data: Record<string, unknown>): Promise<void>;
  addEventDoc(data: Record<string, unknown>): Promise<{ id: string }>;
}

export class GoogleCalendarServiceCore {
  constructor(
    private readonly oauth2Client: CalendarOAuthClientAdapter,
    private readonly calendar: CalendarApiAdapter,
    private readonly loadFirestore: () => Promise<CalendarFirestoreAdapter>,
    private readonly getAppUrl: () => string | undefined = () => process.env.NEXT_PUBLIC_APP_URL,
    private readonly now: () => Date = () => new Date(),
  ) {}

  getAuthUrl(
    userId: string,
    returnTo: string = '/app/dashboard/schedule?step=select_calendar',
  ): string {
    const scopes = [
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/calendar.events',
    ];

    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent',
      state: encodeState({ integration: 'calendar', uid: userId, returnTo }),
    });
  }

  async getTokensFromCode(code: string): Promise<GoogleCalendarTokens> {
    const { tokens } = await this.oauth2Client.getToken(code);
    return tokens as GoogleCalendarTokens;
  }

  setCredentials(tokens: GoogleCalendarTokens): void {
    this.oauth2Client.setCredentials(tokens);
  }

  async refreshAccessToken(refreshToken: string): Promise<GoogleCalendarTokens> {
    this.oauth2Client.setCredentials({ refresh_token: refreshToken });
    const { credentials } = await this.oauth2Client.refreshAccessToken();
    return credentials as GoogleCalendarTokens;
  }

  async saveConfig(userId: string, config: Partial<GoogleCalendarConfig>): Promise<void> {
    const db = await this.loadFirestore();
    await db.saveConfig(userId, {
      ...config,
      userId,
      updatedAt: this.now().toISOString(),
    });
  }

  async deleteConfig(userId: string): Promise<void> {
    const db = await this.loadFirestore();
    await db.deleteConfig(userId);
  }

  async getConfig(userId: string): Promise<GoogleCalendarConfig | null> {
    const db = await this.loadFirestore();
    return db.getConfig(userId);
  }

  googleEventToFirestoreEvent(googleEvent: GoogleCalendarEvent, userId: string): Partial<Event> {
    let start: string;
    let end: string;
    if (googleEvent.start.date) {
      start = `${googleEvent.start.date}T03:00:00.000Z`;
      end = `${googleEvent.end.date}T23:59:59.000Z`;
    } else {
      start = googleEvent.start.dateTime!;
      end = googleEvent.end.dateTime!;
    }

    const extendedProps = googleEvent.extendedProperties?.private;
    const eventType = extendedProps?.eventType as Event['type'] | undefined;
    const isPublic = extendedProps?.isPublic === 'true';

    const event: Partial<Event> = {
      title: googleEvent.summary || 'Sem título',
      description: googleEvent.description || '',
      start,
      end,
      google_calendar_id: googleEvent.id,
      last_synced_at: this.now().toISOString(),
      created_by: userId,
      is_public: isPublic,
      type: eventType || 'outro',
    };

    if (googleEvent.location) {
      event.location = googleEvent.location;
    }

    return event;
  }

  firestoreEventToGoogleEvent(event: Event): Partial<GoogleCalendarEvent> {
    const googleEvent: Partial<GoogleCalendarEvent> = {
      summary: event.title,
      description: event.description || '',
      start: {
        dateTime: event.start,
        timeZone: 'America/Sao_Paulo',
      },
      end: {
        dateTime: event.end,
        timeZone: 'America/Sao_Paulo',
      },
      status: 'confirmed',
      extendedProperties: {
        private: {
          eventType: event.type || 'outro',
          isPublic: event.is_public ? 'true' : 'false',
          firestoreId: event.id || '',
        },
      },
    };

    if (event.location) {
      googleEvent.location = event.location;
    }

    return googleEvent;
  }

  async listCalendars(
    tokens: GoogleCalendarTokens,
  ): Promise<Array<{ id: string; summary: string; description?: string; primary?: boolean }>> {
    this.setCredentials(tokens);

    try {
      const calendarList = await this.calendar.listCalendars();
      if (!calendarList.data.items || calendarList.data.items.length === 0) {
        return [];
      }

      return calendarList.data.items.map((cal) => ({
        id: cal.id!,
        summary: cal.summary || 'Sem nome',
        description: cal.description || undefined,
        primary: cal.primary || undefined,
      }));
    } catch (error: unknown) {
      const err = extractGoogleError(error);
      if (err.code === 401 || err.message?.includes('invalid_grant')) {
        throw new Error('Token expirado ou inválido. Por favor, reconecte sua conta do Google.');
      } else if (err.code === 403) {
        throw new Error(
          'Sem permissão para acessar calendários. Verifique as permissões da conta.',
        );
      } else if (err.code === 'ENOTFOUND' || err.message?.includes('network')) {
        throw new Error('Erro de conexão com o Google Calendar. Verifique sua internet.');
      }

      throw new Error(`Erro ao listar calendários: ${err.message || 'Desconhecido'}`);
    }
  }

  async createCustomCalendar(tokens: GoogleCalendarTokens, calendarName: string): Promise<string> {
    this.setCredentials(tokens);
    const newCalendar = await this.calendar.insertCalendar({
      summary: calendarName,
      description: `Calendário personalizado para ${calendarName}`,
      timeZone: 'America/Sao_Paulo',
    });
    return newCalendar.data.id!;
  }

  async createRecantoCalendar(tokens: GoogleCalendarTokens): Promise<string> {
    this.setCredentials(tokens);
    const calendarList = await this.calendar.listCalendars();
    const recantoCalendar = calendarList.data.items?.find(
      (cal) => cal.summary === 'Recanto do Amor Misericordioso',
    );

    if (recantoCalendar && recantoCalendar.id) {
      return recantoCalendar.id;
    }

    const newCalendar = await this.calendar.insertCalendar({
      summary: 'Recanto do Amor Misericordioso',
      description: 'Agenda da comunidade Recanto do Amor Misericordioso',
      timeZone: 'America/Sao_Paulo',
    });
    return newCalendar.data.id!;
  }

  async fetchGoogleCalendarEvents(
    calendarId: string,
    tokens: GoogleCalendarTokens,
  ): Promise<GoogleCalendarEvent[]> {
    const nowIso = this.now().toISOString();
    this.setCredentials(tokens);

    const response = await this.calendar.listEvents({
      calendarId,
      timeMin: nowIso,
      maxResults: 100,
      singleEvents: true,
      orderBy: 'startTime',
    });

    return (response.data.items || []) as GoogleCalendarEvent[];
  }

  async syncFromGoogleCalendar(userId: string): Promise<SyncResult> {
    const result: SyncResult = {
      success: true,
      eventsAdded: 0,
      eventsUpdated: 0,
      eventsDeleted: 0,
      errors: [],
    };

    try {
      const config = await this.getConfig(userId);
      if (!config || !config.syncEnabled) {
        throw new Error('Google Calendar sync not configured or disabled');
      }

      let tokens = config.tokens;
      if (tokens.expiry_date && this.now().getTime() >= tokens.expiry_date) {
        tokens = await this.refreshAccessToken(tokens.refresh_token);
        await this.saveConfig(userId, { tokens });
      }

      const googleEvents = await this.fetchGoogleCalendarEvents(config.calendarId, tokens);
      const db = await this.loadFirestore();
      const existingList = await db.listSyncedEvents();
      const existingEventsMap = new Map(
        existingList.map((doc) => [doc.google_calendar_id || '', doc]),
      );

      for (const googleEvent of googleEvents) {
        try {
          const existingEvent = existingEventsMap.get(googleEvent.id);
          if (existingEvent) {
            const googleUpdatedTime = googleEvent.updated
              ? new Date(googleEvent.updated).getTime()
              : 0;
            const firestoreUpdatedTime = existingEvent.updated_at
              ? new Date(existingEvent.updated_at).getTime()
              : 0;

            if (googleUpdatedTime > firestoreUpdatedTime) {
              const updates = this.googleEventToFirestoreEvent(googleEvent, userId);
              await db.updateEventDoc(existingEvent.id, {
                ...updates,
                target_audience: existingEvent.target_audience || [
                  'admin',
                  'missionario',
                  'recantiano',
                ],
                updated_at: this.now().toISOString(),
              });
              result.eventsUpdated++;
            }
          } else {
            const newEvent = this.googleEventToFirestoreEvent(googleEvent, userId);
            await db.addEventDoc({
              ...newEvent,
              target_audience: ['admin', 'missionario', 'recantiano'],
              created_at: this.now().toISOString(),
              updated_at: this.now().toISOString(),
            });
            result.eventsAdded++;
          }
        } catch (error) {
          const errorMsg = `Failed to sync event ${googleEvent.id}: ${error instanceof Error ? error.message : 'Unknown'}`;
          result.errors.push(errorMsg);
        }
      }

      await this.saveConfig(userId, {
        lastSync: this.now().toISOString(),
      });
    } catch (error) {
      result.success = false;
      result.errors.push(`Sync failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    return result;
  }

  async createEventInGoogle(event: Event, config: GoogleCalendarConfig): Promise<string> {
    this.setCredentials(config.tokens);
    const googleEvent = this.firestoreEventToGoogleEvent(event);
    const response = await this.calendar.insertEvent({
      calendarId: config.calendarId,
      requestBody: googleEvent,
    });
    return response.data.id!;
  }

  async updateEventInGoogle(event: Event, config: GoogleCalendarConfig): Promise<void> {
    if (!event.google_calendar_id) {
      throw new Error('Event does not have google_calendar_id');
    }
    this.setCredentials(config.tokens);
    const googleEvent = this.firestoreEventToGoogleEvent(event);
    await this.calendar.updateEvent({
      calendarId: config.calendarId,
      eventId: event.google_calendar_id,
      requestBody: googleEvent,
    });
  }

  async deleteEventFromGoogle(
    googleCalendarId: string,
    config: GoogleCalendarConfig,
  ): Promise<void> {
    this.setCredentials(config.tokens);
    await this.calendar.deleteEvent({
      calendarId: config.calendarId,
      eventId: googleCalendarId,
    });
  }

  async setupWebhook(
    userId: string,
    calendarId: string,
    tokens: GoogleCalendarTokens,
  ): Promise<{ channelId: string; resourceId: string; expiration: number }> {
    this.setCredentials(tokens);
    const channelId = `${userId}-${this.now().getTime()}`;
    const webhookUrl = `${this.getAppUrl()}/api/calendar/webhook`;

    const response = await this.calendar.watchEvents({
      calendarId,
      requestBody: {
        id: channelId,
        type: 'web_hook',
        address: webhookUrl,
      },
    });

    return {
      channelId: response.data.id!,
      resourceId: response.data.resourceId!,
      expiration: parseInt(response.data.expiration!, 10),
    };
  }

  async stopWebhook(channelId: string, resourceId: string): Promise<void> {
    await this.calendar.stopChannel({
      requestBody: {
        id: channelId,
        resourceId,
      },
    });
  }
}
