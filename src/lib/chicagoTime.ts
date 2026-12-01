import { Temporal } from '@js-temporal/polyfill';

export const CHICAGO_TIME_ZONE = 'America/Chicago';

export function addCalendarDays(date: string, days: number): string {
  return Temporal.PlainDate.from(date).add({ days }).toString();
}

export function chicagoLocalToDate(date: string, time: string): Date {
  const local = Temporal.PlainDateTime.from(`${date}T${time}`);
  // Never silently shift a nonexistent time or choose one of two repeated times.
  const zoned = local.toZonedDateTime(CHICAGO_TIME_ZONE, { disambiguation: 'reject' });
  return new Date(zoned.epochMilliseconds);
}

export function chicagoDate(instant: string | Date = new Date()): string {
  return Temporal.Instant.from(instant instanceof Date ? instant.toISOString() : instant)
    .toZonedDateTimeISO(CHICAGO_TIME_ZONE).toPlainDate().toString();
}

export function chicagoDayBounds(date: string) {
  return {
    start: chicagoLocalToDate(date, '00:00').toISOString(),
    end: chicagoLocalToDate(addCalendarDays(date, 1), '00:00').toISOString(),
  };
}

export function reservationWindow(date: string, startTime: string, endTime: string, durationMinutes?: number) {
  const endDate = endTime < startTime ? addCalendarDays(date, 1) : date;
  const start = chicagoLocalToDate(date, startTime);
  // A selected elapsed duration resolves an ambiguous fall-back closing time.
  // For example, Saturday 23:00 + 2h ends at the FIRST Sunday 01:00.
  const end = durationMinutes === undefined ? chicagoLocalToDate(endDate, endTime)
    : new Date(start.getTime() + durationMinutes * 60_000);
  const localEnd = Temporal.Instant.from(end.toISOString()).toZonedDateTimeISO(CHICAGO_TIME_ZONE);
  if (localEnd.toPlainDate().toString() !== endDate || localEnd.toPlainTime().toString({ smallestUnit: 'minute' }) !== endTime) {
    throw new RangeError('Duration does not match the selected local end time');
  }
  if (end <= start) throw new RangeError('End time must be after start time');
  return { start: start.toISOString(), end: end.toISOString() };
}

/** A date-only value for date-fns calendar rendering, never an instant. */
export function chicagoCalendarToday(): Date {
  const { year, month, day } = Temporal.PlainDate.from(chicagoDate());
  return new Date(year, month - 1, day);
}
