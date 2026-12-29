import { TextDecoder, TextEncoder } from 'node:util';
import {
  fetchICSContent,
  filterUpcomingEvents,
  formatEventDate,
  parseICS,
  type CalendarEvent,
} from '@/lib/ics-parser';

Object.assign(globalThis, { TextDecoder, TextEncoder });

function toIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

describe('lib/ics-parser', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('parses single, all-day, and recurring events within the [-7d, +6m] window', () => {
    const now = new Date();
    const inTwoDays = new Date(now.getTime() + 2 * 86_400_000);
    const inTwoDaysEnd = new Date(inTwoDays.getTime() + 3_600_000);
    const twoYearsAgo = new Date(now.getTime() - 730 * 86_400_000);

    const dayOnly = new Date(now.getTime() + 5 * 86_400_000);
    const ymd = `${dayOnly.getUTCFullYear()}${String(dayOnly.getUTCMonth() + 1).padStart(2, '0')}${String(dayOnly.getUTCDate()).padStart(2, '0')}`;

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Recanto//Test//PT',
      'BEGIN:VEVENT',
      'UID:ev-1',
      `DTSTART:${toIcsUtc(inTwoDays)}`,
      `DTEND:${toIcsUtc(inTwoDaysEnd)}`,
      'SUMMARY:Retiro de Oração',
      'LOCATION:Capela Central',
      'DESCRIPTION:Encontro comunitário',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-all-day',
      `DTSTART;VALUE=DATE:${ymd}`,
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-old',
      `DTSTART:${toIcsUtc(twoYearsAgo)}`,
      'SUMMARY:Evento Antigo',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-recur',
      `DTSTART:${toIcsUtc(inTwoDays)}`,
      'RRULE:FREQ=WEEKLY;COUNT=2',
      'SUMMARY:Grupo Semanal',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const parsed = parseICS(ics);
    expect(
      parsed.some((e) => e.title === 'Retiro de Oração' && e.location === 'Capela Central'),
    ).toBe(true);
    expect(parsed.some((e) => e.title === 'Sem título' && e.allDay === true)).toBe(true);
    expect(parsed.some((e) => e.title === 'Evento Antigo')).toBe(false);
    expect(parsed.filter((e) => e.title === 'Grupo Semanal')).toHaveLength(2);
  });

  it('filters only upcoming events sorted chronologically and respects limit', () => {
    const now = Date.now();
    const events: CalendarEvent[] = [
      { title: 'Past', startDate: new Date(now - 60_000) },
      { title: 'Later', startDate: new Date(now + 120_000) },
      { title: 'Soon', startDate: new Date(now + 60_000) },
      { title: 'Latest', startDate: new Date(now + 180_000) },
    ];

    const upcoming = filterUpcomingEvents(events, 2);
    expect(upcoming.map((e) => e.title)).toEqual(['Soon', 'Later']);
  });

  it('formats timed and all-day dates in pt-BR', () => {
    const date = new Date(2026, 4, 10, 14, 30);
    const timed = formatEventDate(date, false);
    const allDay = formatEventDate(date, true);

    expect(timed).toContain('2026');
    expect(timed).toContain('14:30');
    expect(allDay).toContain('2026');
    expect(allDay).not.toContain('14:30');
  });

  it('fetches ICS via proxy JSON/base64, fallback proxies, direct fetch, or throws when all fail', async () => {
    const sampleIcs = 'BEGIN:VCALENDAR\nEND:VCALENDAR';
    const b64 = Buffer.from(sampleIcs, 'utf8').toString('base64');

    // 1. AllOrigins base64 data URI
    globalThis.fetch = (async () => ({
      ok: true,
      json: async () => ({ contents: `data:text/calendar;base64,${b64}` }),
    })) as unknown as typeof fetch;
    await expect(fetchICSContent('https://cal.example.com/a.ics')).resolves.toBe(sampleIcs);

    // 2. Fallback to second proxy (CodeTabs)
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      if (calls === 1) return { ok: false, status: 503 } as Response;
      return { ok: true, text: async () => sampleIcs } as Response;
    }) as unknown as typeof fetch;
    await expect(fetchICSContent('https://cal.example.com/a.ics')).resolves.toBe(sampleIcs);

    // 3. Direct fetch after all 3 proxies fail
    calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      if (calls <= 3) return { ok: false, status: 500 } as Response;
      return { ok: true, text: async () => sampleIcs } as Response;
    }) as unknown as typeof fetch;
    await expect(fetchICSContent('https://cal.example.com/a.ics')).resolves.toBe(sampleIcs);

    // 4. All fail
    globalThis.fetch = (async () => ({ ok: false, status: 404 })) as unknown as typeof fetch;
    await expect(fetchICSContent('https://cal.example.com/missing.ics')).rejects.toThrow(
      'Todos os proxies falharam',
    );
  });
});
