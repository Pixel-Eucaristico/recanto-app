import { BaseFirebaseService, type BaseFirebaseOps } from './BaseFirebaseService';
import {
  EventServiceCore,
  type EventCalendarSyncAdapter,
  type EventServiceStore,
} from './EventService.core';
import type { Event } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';

export interface EventServiceDeps {
  ops?: BaseFirebaseOps;
  queryUpcoming?: EventServiceStore['queryUpcoming'];
  queryPublic?: EventServiceStore['queryPublic'];
  getCalendarService?: () => Promise<EventCalendarSyncAdapter>;
  isServerSide?: () => boolean;
}

export class EventService extends BaseFirebaseService<Event> {
  private readonly core: EventServiceCore;

  constructor(deps: EventServiceDeps = {}) {
    super('events', deps.ops);
    this.core = new EventServiceCore(
      {
        create: (data) => this.create(data),
        get: (id) => this.get(id),
        update: (id, data) => this.update(id, data),
        delete: (id) => this.delete(id),
        queryByField: (field, value) => this.queryByField(field, value),
        queryWithFilters: (filters) => this.queryWithFilters(filters),
        queryUpcoming:
          deps.queryUpcoming ??
          (async (todayIso, limitCount, onlyPublic) => {
            const {
              collection,
              query,
              where,
              orderBy: firestoreOrderBy,
              limit: firestoreLimit,
              getDocs,
            } = await import('firebase/firestore');
            type QueryConstraint = import('firebase/firestore').QueryConstraint;
            const { firestore } = await import('@/domains/auth/services/firebaseClient');

            const collectionRef = collection(firestore, 'events');
            const constraints: QueryConstraint[] = [
              where('start', '>=', todayIso),
              firestoreOrderBy('start', 'asc'),
              firestoreLimit(limitCount),
            ];

            if (onlyPublic) {
              constraints.unshift(where('is_public', '==', true));
            }

            const q = query(collectionRef, ...constraints);
            const snapshot = await getDocs(q);
            return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Event);
          }),
        queryPublic:
          deps.queryPublic ??
          (async (todayIso, limitCount) => {
            const {
              collection,
              query,
              where,
              orderBy: firestoreOrderBy,
              limit: firestoreLimit,
              getDocs,
            } = await import('firebase/firestore');
            const { firestore } = await import('@/domains/auth/services/firebaseClient');

            const collectionRef = collection(firestore, 'events');
            const q = query(
              collectionRef,
              where('is_public', '==', true),
              where('start', '>=', todayIso),
              firestoreOrderBy('start', 'asc'),
              firestoreLimit(limitCount),
            );

            const snapshot = await getDocs(q);
            return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Event);
          }),
      },
      deps.getCalendarService ??
        (async () => {
          if (typeof window === 'undefined') {
            const { googleCalendarService } =
              await import('@/integrations/google-calendar/GoogleCalendarService');
            return googleCalendarService;
          }
          throw new Error('Google Calendar sync is server-side only');
        }),
      deps.isServerSide,
    );
  }

  async getEventsByType(type: Event['type']): Promise<Event[]> {
    return this.core.getEventsByType(type);
  }

  async getEventsByRole(role: Role): Promise<Event[]> {
    return this.core.getEventsByRole(role);
  }

  async getEventsByPeriod(startDate: string, endDate: string): Promise<Event[]> {
    return this.core.getEventsByPeriod(startDate, endDate);
  }

  async getUpcomingEvents(limit: number = 10, onlyPublic: boolean = false): Promise<Event[]> {
    return this.core.getUpcomingEvents(limit, onlyPublic);
  }

  async getPublicEvents(limit: number = 10): Promise<Event[]> {
    return this.core.getPublicEvents(limit);
  }

  async setPublic(eventId: string, isPublic: boolean): Promise<void> {
    await this.core.setPublic(eventId, isPublic);
  }

  async createAndSync(event: Event, userId: string): Promise<Event> {
    return this.core.createAndSync(event, userId);
  }

  async updateAndSync(eventId: string, updates: Partial<Event>, userId: string): Promise<void> {
    await this.core.updateAndSync(eventId, updates, userId);
  }

  async deleteAndSync(eventId: string, userId: string): Promise<void> {
    await this.core.deleteAndSync(eventId, userId);
  }
}

export const eventService = new EventService();
export default eventService;
