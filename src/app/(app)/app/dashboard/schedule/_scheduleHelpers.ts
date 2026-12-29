import type { Role } from '@/features/auth/types/user';
import type { Event as EventType } from '@/types/firebase-entities';

export function filterVisibleScheduleEvents(
  eventList: EventType[],
  userRole: Role | undefined,
  canManageCalendar: boolean,
): EventType[] {
  return eventList.filter((ev) => {
    if (userRole === 'admin' || canManageCalendar) return true;
    if (ev.is_public) return true;
    if (ev.target_audience && userRole && ev.target_audience.includes(userRole)) return true;
    return false;
  });
}

export function sortScheduleEvents(events: EventType[]): EventType[] {
  return [...events].sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

export interface BuildScheduleEventPayloadInput {
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  type: EventType['type'];
  location: string;
  isPublic: boolean;
  targetAudience: Role[];
  userId?: string;
}

export function validateScheduleEventTimes(
  startTime: string,
  endTime: string,
): { ok: true; startDate: Date; endDate: Date } | { ok: false; error: string } {
  if (!startTime) {
    return { ok: false, error: 'Por favor, preencha a data de início.' };
  }
  const startDate = new Date(startTime);
  const endDate = endTime ? new Date(endTime) : startDate;
  if (endDate < startDate) {
    return {
      ok: false,
      error: 'A data de término não pode ser anterior à data de início.',
    };
  }
  return { ok: true, startDate, endDate };
}

export function buildScheduleEventUpdate(
  input: BuildScheduleEventPayloadInput,
  startDate: Date,
  endDate: Date,
): Partial<EventType> {
  const updatedEvent: Partial<EventType> = {
    title: input.title,
    type: input.type,
    start: startDate.toISOString(),
    end: endDate.toISOString(),
    is_public: input.isPublic,
    target_audience: input.targetAudience,
  };
  if (input.description.trim()) updatedEvent.description = input.description;
  if (input.location.trim()) updatedEvent.location = input.location;
  return updatedEvent;
}

export function buildScheduleEventCreate(
  input: BuildScheduleEventPayloadInput,
  startDate: Date,
  endDate: Date,
  createdBy: string,
  nowIso = new Date().toISOString(),
): Omit<EventType, 'id' | 'description'> & { description?: string } {
  const created: Omit<EventType, 'id' | 'description'> & { description?: string } = {
    title: input.title,
    type: input.type,
    start: startDate.toISOString(),
    end: endDate.toISOString(),
    is_public: input.isPublic,
    target_audience: input.targetAudience,
    created_by: createdBy,
    created_at: nowIso,
  };
  if (input.description.trim()) created.description = input.description;
  if (input.location.trim()) created.location = input.location;
  return created;
}
