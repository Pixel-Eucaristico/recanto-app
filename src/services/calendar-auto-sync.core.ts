import type { Event } from '@/types/firebase-entities';
import type { GoogleCalendarConfig } from '@/types/google-calendar';

export interface CalendarAutoSyncAdapter {
  getEnabledConfigs(): Promise<Array<{ userId: string; config: GoogleCalendarConfig }>>;
  getUserRole(userId: string): Promise<string | null>;
  syncFromGoogleCalendar(userId: string): Promise<{ eventsAdded?: number }>;
  getFutureEvents(sinceIso: string, limit: number): Promise<Event[]>;
  getEventById(eventId: string): Promise<Event | null>;
  createEventInGoogle(
    event: Event,
    config: GoogleCalendarConfig & { role?: string | null },
  ): Promise<string>;
  updateEventInGoogle(
    event: Event,
    config: GoogleCalendarConfig & { role?: string | null },
  ): Promise<void>;
  updateEventSyncFields(
    eventId: string,
    fields: { google_calendar_id?: string; last_synced_at: string },
  ): Promise<void>;
}

export class CalendarAutoSyncCore {
  private syncInterval: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly loadAdapter: () => Promise<CalendarAutoSyncAdapter>,
    private readonly getIntervalMs: () => number = () => {
      const envInterval = process.env.CALENDAR_SYNC_INTERVAL_MS;
      return envInterval ? parseInt(envInterval, 10) : 3600000;
    },
    private readonly now: () => Date = () => new Date(),
  ) {}

  startAutoSync(): void {
    if (this.syncInterval) {
      console.log('⏭️ Sync automático já está rodando');
      return;
    }

    const intervalMs = this.getIntervalMs();
    const intervalMinutes = Math.floor(intervalMs / 60000);
    console.log(`🔄 Iniciando sync automático a cada ${intervalMinutes} minutos`);

    void this.syncAllUsers();

    this.syncInterval = setInterval(() => {
      void this.syncAllUsers();
    }, intervalMs);
  }

  stopAutoSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      console.log('⏸️ Sync automático parado');
    }
  }

  isRunning(): boolean {
    return this.syncInterval !== null;
  }

  async syncAllUsers(): Promise<{ totalImported: number; totalExported: number; errors: number }> {
    try {
      const startTime = Date.now();
      const adapter = await this.loadAdapter();
      const configs = await adapter.getEnabledConfigs();

      if (configs.length === 0) {
        return { totalImported: 0, totalExported: 0, errors: 0 };
      }

      let totalImported = 0;
      let totalExported = 0;
      let errors = 0;

      console.log(`🔄 Iniciando sync: ${configs.length} calendários`);

      for (const { userId, config } of configs) {
        try {
          const userRole = await adapter.getUserRole(userId);
          const configWithRole = { ...config, role: userRole };

          const importResult = await adapter.syncFromGoogleCalendar(userId);
          totalImported += importResult.eventsAdded || 0;

          const exported = await this.exportNewEventsForUser(configWithRole, adapter);
          totalExported += exported;
        } catch (error) {
          errors++;
          console.error(
            `❌ Erro ao sincronizar usuário ${userId}:`,
            error instanceof Error ? error.message : 'Unknown',
          );
        }
      }

      const duration = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(
        `✅ Sync concluído em ${duration}s: ${totalImported} importados, ${totalExported} exportados${errors > 0 ? `, ${errors} erros` : ''}`,
      );

      return { totalImported, totalExported, errors };
    } catch (error) {
      console.error(
        '❌ Erro no sync automático:',
        error instanceof Error ? error.message : 'Unknown',
      );
      return { totalImported: 0, totalExported: 0, errors: 1 };
    }
  }

  async exportNewEventsForUser(
    config: GoogleCalendarConfig & { role?: string | null },
    adapterOverride?: CalendarAutoSyncAdapter,
  ): Promise<number> {
    try {
      const adapter = adapterOverride ?? (await this.loadAdapter());
      const nowIso = this.now().toISOString();
      const events = await adapter.getFutureEvents(nowIso, 100);

      if (events.length === 0) {
        return 0;
      }

      const isAdmin = config.role === 'admin';
      const eventsToExport = events.filter(
        (event) => !event.google_calendar_id && (isAdmin || event.is_public),
      );

      if (eventsToExport.length === 0) {
        return 0;
      }

      let exported = 0;

      for (const event of eventsToExport) {
        try {
          const googleEventId = await adapter.createEventInGoogle(event, config);

          await adapter.updateEventSyncFields(event.id, {
            google_calendar_id: googleEventId,
            last_synced_at: this.now().toISOString(),
          });

          exported++;
        } catch (error) {
          console.error(
            `❌ Erro ao exportar evento ${event.id}:`,
            error instanceof Error ? error.message : 'Unknown',
          );
        }
      }

      return exported;
    } catch (error) {
      console.error(
        `❌ Erro ao exportar eventos:`,
        error instanceof Error ? error.message : 'Unknown',
      );
      return 0;
    }
  }

  async syncEvent(eventId: string): Promise<void> {
    try {
      const adapter = await this.loadAdapter();
      const event = await adapter.getEventById(eventId);

      if (!event) {
        throw new Error('Evento não encontrado');
      }

      const configs = await adapter.getEnabledConfigs();

      for (const { userId, config } of configs) {
        try {
          const userRole = await adapter.getUserRole(userId);
          const isAdmin = userRole === 'admin';
          if (!isAdmin && !event.is_public) {
            continue;
          }

          const configWithRole = { ...config, role: userRole };

          if (event.google_calendar_id) {
            await adapter.updateEventInGoogle(event, configWithRole);
          } else {
            const googleEventId = await adapter.createEventInGoogle(event, configWithRole);

            await adapter.updateEventSyncFields(event.id, {
              google_calendar_id: googleEventId,
              last_synced_at: this.now().toISOString(),
            });
          }
        } catch (error) {
          console.error(
            `❌ Erro ao sincronizar evento para usuário ${userId}:`,
            error instanceof Error ? error.message : 'Unknown',
          );
        }
      }
    } catch (error) {
      console.error(
        '❌ Erro ao sincronizar evento:',
        error instanceof Error ? error.message : 'Unknown',
      );
      throw error;
    }
  }
}
