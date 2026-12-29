import { NextResponse } from 'next/server';
import type { Event } from '@/types/firebase-entities';
import type {
  GoogleCalendarConfig,
  GoogleCalendarTokens,
  SyncResult,
} from '@/types/google-calendar';

export interface CalendarSessionUser {
  uid: string;
  email?: string;
  role?: unknown;
}

export interface CalendarRoutesService {
  getAuthUrl(uid: string, returnTo?: string): string;
  getTokensFromCode(code: string): Promise<GoogleCalendarTokens>;
  saveConfig(userId: string, config: Partial<GoogleCalendarConfig>): Promise<void>;
  getConfig(userId: string): Promise<GoogleCalendarConfig | null>;
  deleteConfig(userId: string): Promise<void>;
  refreshAccessToken(refreshToken: string): Promise<GoogleCalendarTokens>;
  listCalendars(
    tokens: GoogleCalendarTokens,
  ): Promise<Array<{ id: string; summary: string; description?: string; primary?: boolean }>>;
  createCustomCalendar(tokens: GoogleCalendarTokens, calendarName: string): Promise<string>;
  createRecantoCalendar(tokens: GoogleCalendarTokens): Promise<string>;
  setupWebhook(
    userId: string,
    calendarId: string,
    tokens: GoogleCalendarTokens,
  ): Promise<{ channelId: string; resourceId: string; expiration: number }>;
  stopWebhook(channelId: string, resourceId: string): Promise<void>;
  syncFromGoogleCalendar(userId: string): Promise<SyncResult>;
  createEventInGoogle(event: Event, config: GoogleCalendarConfig): Promise<string>;
  updateEventInGoogle(event: Event, config: GoogleCalendarConfig): Promise<void>;
}

export async function handleCalendarAuthGet(
  reqUrl: string,
  deps: {
    verifySession: () => Promise<CalendarSessionUser | null>;
    getAuthUrl: CalendarRoutesService['getAuthUrl'];
  },
) {
  try {
    const session = await deps.verifySession();
    const fallbackReturn = '/app/dashboard/schedule?step=select_calendar';
    if (!session) {
      return NextResponse.redirect(
        new URL(
          `/app/login?error=session_expired&redirect=${encodeURIComponent(fallbackReturn)}`,
          reqUrl,
        ),
      );
    }
    const returnTo = new URL(reqUrl).searchParams.get('return_to') ?? fallbackReturn;
    return NextResponse.redirect(deps.getAuthUrl(session.uid, returnTo));
  } catch {
    return NextResponse.redirect(new URL('/app/dashboard/schedule?error=auth_failed', reqUrl));
  }
}

export async function handleCalendarAutoSyncPost(
  request: Request,
  deps: {
    verifySession: () => Promise<CalendarSessionUser | null>;
    startAutoSync: () => void;
    stopAutoSync: () => void;
  },
) {
  try {
    const session = await deps.verifySession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized - Admin only' }, { status: 403 });
    }

    const { action } = (await request.json()) as { action?: string };
    if (action === 'start') {
      deps.startAutoSync();
      return NextResponse.json({ success: true, message: 'Sincronização automática iniciada' });
    }
    if (action === 'stop') {
      deps.stopAutoSync();
      return NextResponse.json({ success: true, message: 'Sincronização automática parada' });
    }
    return NextResponse.json({ error: 'Ação inválida. Use "start" ou "stop"' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Failed to control auto sync' }, { status: 500 });
  }
}

export async function handleCalendarCallbackGet(
  reqUrl: string,
  deps: {
    getUser: (userId: string) => Promise<{ exists: boolean; email?: string }>;
    getTokensFromCode: CalendarRoutesService['getTokensFromCode'];
    saveConfig: CalendarRoutesService['saveConfig'];
  },
) {
  try {
    const { searchParams } = new URL(reqUrl);
    const userId = searchParams.get('state');
    const code = searchParams.get('code');

    if (!userId) {
      return NextResponse.redirect(new URL('/app/login?error=invalid_state', reqUrl));
    }
    if (!code) {
      return NextResponse.redirect(new URL('/app/dashboard/schedule?error=no_code', reqUrl));
    }

    const user = await deps.getUser(userId);
    if (!user.exists) {
      return NextResponse.redirect(new URL('/app/login?error=user_not_found', reqUrl));
    }
    if (!user.email) {
      return NextResponse.redirect(new URL('/app/dashboard/schedule?error=no_email', reqUrl));
    }

    const tokens = await deps.getTokensFromCode(code);
    await deps.saveConfig(userId, {
      userId,
      tokens,
      syncEnabled: false,
      lastSync: undefined,
    });

    return NextResponse.redirect(new URL('/app/dashboard/schedule?step=select_calendar', reqUrl));
  } catch {
    return NextResponse.redirect(new URL('/app/dashboard/schedule?error=auth_failed', reqUrl));
  }
}

export async function handleCalendarConfigurePost(
  request: Request,
  deps: {
    verifySession: () => Promise<CalendarSessionUser | null>;
    service: Pick<
      CalendarRoutesService,
      | 'getConfig'
      | 'createCustomCalendar'
      | 'createRecantoCalendar'
      | 'saveConfig'
      | 'setupWebhook'
      | 'syncFromGoogleCalendar'
    >;
  },
) {
  try {
    const session = await deps.verifySession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { calendarId, customCalendarName } = (await request.json()) as {
      calendarId?: string;
      customCalendarName?: string;
    };

    const config = await deps.service.getConfig(session.uid);
    if (!config || !config.tokens) {
      return NextResponse.json(
        { error: 'OAuth tokens not found. Please reconnect Google Calendar.' },
        { status: 400 },
      );
    }

    let selectedCalendarId = calendarId;
    if (typeof customCalendarName === 'string' && customCalendarName.trim().length > 0) {
      selectedCalendarId = await deps.service.createCustomCalendar(
        config.tokens,
        customCalendarName.trim(),
      );
    }
    if (!selectedCalendarId) {
      selectedCalendarId = await deps.service.createRecantoCalendar(config.tokens);
    }

    await deps.service.saveConfig(session.uid, {
      calendarId: selectedCalendarId,
      syncEnabled: true,
      lastSync: new Date().toISOString(),
    });

    try {
      const webhook = await deps.service.setupWebhook(
        session.uid,
        selectedCalendarId,
        config.tokens,
      );
      await deps.service.saveConfig(session.uid, {
        webhookChannelId: webhook.channelId,
        webhookResourceId: webhook.resourceId,
        webhookExpiration: webhook.expiration,
      });
    } catch {
      // Non-fatal webhook setup error
    }

    await deps.service.syncFromGoogleCalendar(session.uid);

    return NextResponse.json({
      success: true,
      calendarId: selectedCalendarId,
      message: 'Calendar configured successfully',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to configure calendar' },
      { status: 500 },
    );
  }
}

export async function handleCalendarDisconnectPost(deps: {
  verifySession: () => Promise<CalendarSessionUser | null>;
  service: Pick<CalendarRoutesService, 'getConfig' | 'stopWebhook' | 'deleteConfig'>;
}) {
  try {
    const session = await deps.verifySession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const config = await deps.service.getConfig(session.uid);
    if (config?.webhookChannelId) {
      try {
        await deps.service.stopWebhook(config.webhookChannelId, config.webhookResourceId!);
      } catch {
        // Non-fatal
      }
    }

    await deps.service.deleteConfig(session.uid);
    return NextResponse.json({
      success: true,
      message: 'Google Calendar desconectado com sucesso',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 });
  }
}

export async function handleCalendarListGet(deps: {
  verifySession: () => Promise<CalendarSessionUser | null>;
  service: Pick<
    CalendarRoutesService,
    'getConfig' | 'refreshAccessToken' | 'saveConfig' | 'listCalendars'
  >;
  nowMs?: () => number;
}) {
  try {
    const session = await deps.verifySession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const config = await deps.service.getConfig(session.uid);
    if (!config || !config.tokens) {
      return NextResponse.json({ error: 'Google Calendar not connected' }, { status: 400 });
    }

    let tokens = config.tokens;
    const now = (deps.nowMs ?? Date.now)();
    if (tokens.expiry_date && now >= tokens.expiry_date) {
      tokens = await deps.service.refreshAccessToken(tokens.refresh_token);
      await deps.service.saveConfig(session.uid, { tokens });
    }

    const calendars = await deps.service.listCalendars(tokens);
    return NextResponse.json({ calendars });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to list calendars',
        details: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 },
    );
  }
}

export async function handleCalendarListPost(
  request: Request,
  deps: {
    verifySession: () => Promise<CalendarSessionUser | null>;
    service: Pick<CalendarRoutesService, 'getConfig' | 'createCustomCalendar'>;
  },
) {
  try {
    const session = await deps.verifySession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { calendarName } = (await request.json()) as { calendarName?: string };
    if (!calendarName || typeof calendarName !== 'string' || calendarName.trim().length === 0) {
      return NextResponse.json({ error: 'Calendar name is required' }, { status: 400 });
    }

    const config = await deps.service.getConfig(session.uid);
    if (!config || !config.tokens) {
      return NextResponse.json({ error: 'Google Calendar not connected' }, { status: 400 });
    }

    const calendarId = await deps.service.createCustomCalendar(config.tokens, calendarName.trim());
    return NextResponse.json({
      success: true,
      calendarId,
      calendarName: calendarName.trim(),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create calendar' },
      { status: 500 },
    );
  }
}

export async function handleCalendarStatusGet(deps: {
  verifySession: () => Promise<CalendarSessionUser | null>;
  getConfig: CalendarRoutesService['getConfig'];
}) {
  try {
    const session = await deps.verifySession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const config = await deps.getConfig(session.uid);
    return NextResponse.json({
      connected: !!config && config.syncEnabled,
      lastSync: config?.lastSync || null,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to check calendar status' }, { status: 500 });
  }
}

export async function handleCalendarSyncPost(deps: {
  verifySession: () => Promise<CalendarSessionUser | null>;
  syncFromGoogleCalendar: CalendarRoutesService['syncFromGoogleCalendar'];
}) {
  try {
    const session = await deps.verifySession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = await deps.syncFromGoogleCalendar(session.uid);
    if (!result.success) {
      return NextResponse.json({ error: 'Sync failed', details: result.errors }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Sync completed successfully',
      stats: {
        added: result.eventsAdded,
        updated: result.eventsUpdated,
        deleted: result.eventsDeleted,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Failed to sync calendar',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}

export async function handleCalendarWebhookPost(
  request: Request,
  deps: {
    findUserIdByChannel: (channelId: string, resourceId: string) => Promise<string | null>;
    syncFromGoogleCalendar: (userId: string) => Promise<unknown>;
  },
) {
  try {
    const channelId = request.headers.get('x-goog-channel-id');
    const resourceState = request.headers.get('x-goog-resource-state');
    const resourceId = request.headers.get('x-goog-resource-id');

    if (!channelId || !resourceId) {
      return NextResponse.json({ error: 'Invalid webhook request' }, { status: 400 });
    }

    if (resourceState === 'sync') {
      return NextResponse.json({ success: true });
    }

    const userId = await deps.findUserIdByChannel(channelId, resourceId);
    if (!userId) {
      return NextResponse.json({ error: 'Channel not found' }, { status: 404 });
    }

    deps.syncFromGoogleCalendar(userId).catch((error) => {
      console.error('Background sync failed:', error);
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to process webhook' }, { status: 500 });
  }
}

export async function handleCalendarExportPost(deps: {
  verifySession: () => Promise<CalendarSessionUser | null>;
  getConfig: CalendarRoutesService['getConfig'];
  listFutureEvents: (sinceIso: string, limit: number) => Promise<Event[]>;
  createEventInGoogle: CalendarRoutesService['createEventInGoogle'];
  updateEventInGoogle: CalendarRoutesService['updateEventInGoogle'];
  updateEventSyncFields: (
    eventId: string,
    fields: { google_calendar_id?: string; last_synced_at: string },
  ) => Promise<void>;
  now?: () => Date;
}) {
  try {
    const session = await deps.verifySession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isAdmin = session.role === 'admin';
    const config = await deps.getConfig(session.uid);
    if (!config || !config.syncEnabled) {
      return NextResponse.json(
        { error: 'Google Calendar not connected or sync disabled' },
        { status: 400 },
      );
    }

    const nowDate = (deps.now ?? (() => new Date()))();
    const events = await deps.listFutureEvents(nowDate.toISOString(), 100);

    if (events.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No events to export',
        stats: { total: 0, exported: 0, failed: 0, scope: isAdmin ? 'all' : 'public_only' },
      });
    }

    const eventsToCreate: Event[] = [];
    const eventsToUpdate: Event[] = [];
    const alreadySynced: string[] = [];
    const skippedNonPublic: string[] = [];

    for (const event of events) {
      const wasModified =
        event.updated_at &&
        event.last_synced_at &&
        new Date(event.updated_at).getTime() > new Date(event.last_synced_at).getTime();

      if (event.google_calendar_id) {
        if (wasModified) {
          if (isAdmin || event.is_public) eventsToUpdate.push(event);
          else skippedNonPublic.push(event.title);
        } else {
          alreadySynced.push(event.title);
        }
        continue;
      }

      if (isAdmin || event.is_public) eventsToCreate.push(event);
      else skippedNonPublic.push(event.title);
    }

    if (eventsToCreate.length === 0 && eventsToUpdate.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No events to create or update',
        stats: {
          total: events.length,
          created: 0,
          updated: 0,
          failed: 0,
          alreadySynced: alreadySynced.length,
          skippedNonPublic: skippedNonPublic.length,
          scope: isAdmin ? 'all' : 'public_only',
        },
        details: { alreadySynced, skippedNonPublic },
      });
    }

    let created = 0;
    let updated = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const event of eventsToCreate) {
      try {
        const googleEventId = await deps.createEventInGoogle(event, config);
        await deps.updateEventSyncFields(event.id, {
          google_calendar_id: googleEventId,
          last_synced_at: nowDate.toISOString(),
        });
        created++;
      } catch (error) {
        failed++;
        errors.push(
          `Failed to create "${event.title}": ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
    }

    for (const event of eventsToUpdate) {
      try {
        await deps.updateEventInGoogle(event, config);
        await deps.updateEventSyncFields(event.id, {
          last_synced_at: nowDate.toISOString(),
        });
        updated++;
      } catch (error) {
        failed++;
        errors.push(
          `Failed to update "${event.title}": ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: `Exported ${created + updated} events to Google Calendar (${created} created, ${updated} updated)`,
      stats: {
        total: eventsToCreate.length + eventsToUpdate.length,
        created,
        updated,
        exported: created + updated,
        failed,
        scope: isAdmin ? 'all' : 'public_only',
      },
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Failed to export events',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}
