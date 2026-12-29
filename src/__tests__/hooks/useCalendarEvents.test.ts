import { TextDecoder, TextEncoder } from 'node:util';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useCalendarEvents } from '@/hooks/useCalendarEvents';

Object.assign(globalThis, { TextDecoder, TextEncoder });

function makeUpcomingIcs(summary: string): string {
  const future = new Date(Date.now() + 3 * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const dt =
    `${future.getUTCFullYear()}${pad(future.getUTCMonth() + 1)}${pad(future.getUTCDate())}` +
    `T${pad(future.getUTCHours())}${pad(future.getUTCMinutes())}${pad(future.getUTCSeconds())}Z`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:hook-ev-1',
    `DTSTART:${dt}`,
    `SUMMARY:${summary}`,
    'LOCATION:Santuário',
    'DESCRIPTION:Celebração',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

describe('hooks/useCalendarEvents', () => {
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  const originalLog = console.log;

  beforeEach(() => {
    console.error = () => {};
    console.log = () => {};
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    console.error = originalError;
    console.log = originalLog;
  });

  it('loads and formats upcoming calendar events from ICS URL and supports refresh', async () => {
    let summary = 'Adoração';
    globalThis.fetch = (async () => ({
      ok: true,
      json: async () => ({ contents: makeUpcomingIcs(summary) }),
    })) as unknown as typeof fetch;

    const { result } = renderHook(() =>
      useCalendarEvents({
        calendarUrl: 'https://cal.example.com/events.ics',
        limit: 5,
        refreshInterval: 0,
      }),
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.events).toHaveLength(1);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.formattedEvents[0]).toMatchObject({
      title: 'Adoração',
      location: 'Santuário',
      description: 'Celebração',
    });

    summary = 'Missa Dominical';
    await act(async () => {
      await result.current.refreshEvents();
    });

    expect(result.current.formattedEvents[0].title).toBe('Missa Dominical');
  });

  it('stays idle when URL is missing and sets error on fetch failure', async () => {
    const { result: noUrl } = renderHook(() => useCalendarEvents({ refreshInterval: 0 }));

    await act(async () => {
      await noUrl.current.refreshEvents();
    });
    expect(noUrl.current.events).toEqual([]);
    expect(noUrl.current.error).toBeNull();

    globalThis.fetch = (async () => ({ ok: false, status: 500 })) as unknown as typeof fetch;

    const { result: failed } = renderHook(() =>
      useCalendarEvents({
        calendarUrl: 'https://cal.example.com/fail.ics',
        refreshInterval: 0,
      }),
    );

    await waitFor(() => {
      expect(failed.current.loading).toBe(false);
      expect(failed.current.error).toBeTruthy();
    });

    await act(async () => {
      await failed.current.refreshEvents();
    });
    expect(failed.current.error).toBe(
      'Todos os proxies falharam e requisição direta não funcionou',
    );
  });

  it('triggers periodic auto-refresh and clears interval on unmount', async () => {
    jest.useFakeTimers();
    let count = 0;
    globalThis.fetch = (async () => {
      count++;
      return {
        ok: true,
        json: async () => ({ contents: makeUpcomingIcs(`Evento ${count}`) }),
      };
    }) as unknown as typeof fetch;

    try {
      const { result, unmount } = renderHook(() =>
        useCalendarEvents({
          calendarUrl: 'https://cal.example.com/poll.ics',
          refreshInterval: 60_000,
        }),
      );

      await act(async () => {
        await Promise.resolve();
      });
      expect(count).toBeGreaterThanOrEqual(1);

      const beforeInterval = count;
      await act(async () => {
        jest.advanceTimersByTime(60_000);
        await Promise.resolve();
      });
      expect(count).toBeGreaterThan(beforeInterval);
      expect(result.current.events.length).toBe(1);

      const afterInterval = count;
      unmount();
      await act(async () => {
        jest.advanceTimersByTime(120_000);
        await Promise.resolve();
      });
      expect(count).toBe(afterInterval);
    } finally {
      jest.useRealTimers();
    }
  });
});
