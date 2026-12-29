import type { Event } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';
import type { GoogleCalendarConfig } from '@/types/google-calendar';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export interface EventCalendarSyncAdapter {
  getConfig(userId: string): Promise<GoogleCalendarConfig | null>;
  createEventInGoogle(event: Event, config: GoogleCalendarConfig): Promise<string>;
  updateEventInGoogle(event: Event, config: GoogleCalendarConfig): Promise<void>;
  deleteEventFromGoogle(googleEventId: string, config: GoogleCalendarConfig): Promise<void>;
}

export interface EventServiceStore extends Pick<
  FirebaseServiceStore<Event>,
  'create' | 'get' | 'update' | 'delete' | 'queryByField' | 'queryWithFilters'
> {
  queryUpcoming(todayIso: string, limit: number, onlyPublic: boolean): Promise<Event[]>;
  queryPublic(todayIso: string, limit: number): Promise<Event[]>;
}

export class EventServiceCore {
  constructor(
    private readonly store: EventServiceStore,
    private readonly loadCalendarSync: () => Promise<EventCalendarSyncAdapter>,
    private readonly isServerSide: () => boolean = () => typeof window === 'undefined',
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getEventsByType(type: Event['type']): Promise<Event[]> {
    return this.store.queryByField('type', type);
  }

  async getEventsByRole(role: Role): Promise<Event[]> {
    return this.store.queryWithFilters([
      { field: 'target_audience', operator: 'array-contains', value: role },
    ]);
  }

  async getEventsByPeriod(startDate: string, endDate: string): Promise<Event[]> {
    return this.store.queryWithFilters([
      { field: 'start', operator: '>=', value: startDate },
      { field: 'start', operator: '<=', value: endDate },
    ]);
  }

  async getUpcomingEvents(limit: number = 10, onlyPublic: boolean = false): Promise<Event[]> {
    const current = this.now();
    const today = new Date(
      current.getFullYear(),
      current.getMonth(),
      current.getDate(),
    ).toISOString();
    return this.store.queryUpcoming(today, limit, onlyPublic);
  }

  async getPublicEvents(limit: number = 10): Promise<Event[]> {
    const today = this.now().toISOString();
    return this.store.queryPublic(today, limit);
  }

  async setPublic(eventId: string, isPublic: boolean): Promise<void> {
    await this.store.update(eventId, { is_public: isPublic });
  }

  async createAndSync(event: Event, userId: string): Promise<Event> {
    const createdEvent = await this.store.create(event);

    if (this.isServerSide()) {
      try {
        const googleCalendarService = await this.loadCalendarSync();
        const config = await googleCalendarService.getConfig(userId);

        if (config && config.syncEnabled) {
          const googleEventId = await googleCalendarService.createEventInGoogle(
            createdEvent,
            config,
          );

          await this.store.update(createdEvent.id, {
            google_calendar_id: googleEventId,
            last_synced_at: this.now().toISOString(),
          });
        }
      } catch (error) {
        console.error('Failed to sync event to Google Calendar:', error);
      }
    }

    return createdEvent;
  }

  async updateAndSync(eventId: string, updates: Partial<Event>, userId: string): Promise<void> {
    await this.store.update(eventId, updates);

    if (this.isServerSide()) {
      try {
        const event = await this.store.get(eventId);
        if (!event || !event.google_calendar_id) return;

        const googleCalendarService = await this.loadCalendarSync();
        const config = await googleCalendarService.getConfig(userId);

        if (config && config.syncEnabled) {
          await googleCalendarService.updateEventInGoogle(event, config);
          await this.store.update(eventId, {
            last_synced_at: this.now().toISOString(),
          });
        }
      } catch (error) {
        console.error('Failed to sync event update to Google Calendar:', error);
      }
    }
  }

  async deleteAndSync(eventId: string, userId: string): Promise<void> {
    const event = await this.store.get(eventId);

    await this.store.delete(eventId);

    if (this.isServerSide() && event?.google_calendar_id) {
      try {
        const googleCalendarService = await this.loadCalendarSync();
        const config = await googleCalendarService.getConfig(userId);

        if (config && config.syncEnabled) {
          await googleCalendarService.deleteEventFromGoogle(event.google_calendar_id, config);
        }
      } catch (error) {
        console.error('Failed to sync event deletion to Google Calendar:', error);
      }
    }
  }
}
