import { chicagoLocalToDate } from './chicagoTime';

export { chicagoLocalToDate } from './chicagoTime';
export const MIN_ADVANCE_BOOKING_HOURS = 3;

export function getMinAdvanceBookingMs(): number {
  return MIN_ADVANCE_BOOKING_HOURS * 60 * 60 * 1000;
}

export function getMsUntilStart(date: string, startTime: string): number {
  return chicagoLocalToDate(date, startTime).getTime() - Date.now();
}

/** Start time is already in the past (Minnesota local time). */
export function isTimeSlotPast(date: string, startTime: string): boolean {
  return getMsUntilStart(date, startTime) < 0;
}

/** Start time is in the future but within the minimum advance window. */
export function isTimeSlotWithinAdvanceWindow(date: string, startTime: string): boolean {
  const msUntilStart = getMsUntilStart(date, startTime);
  return msUntilStart >= 0 && msUntilStart < getMinAdvanceBookingMs();
}

/** True when the start time is at least MIN_ADVANCE_BOOKING_HOURS from now. */
export function isReservationStartBookable(date: string, startTime: string): boolean {
  return getMsUntilStart(date, startTime) >= getMinAdvanceBookingMs();
}

export function isReservationStartBookableFromIso(startTimeIso: string): boolean {
  const start = new Date(startTimeIso);
  if (Number.isNaN(start.getTime())) return false;
  return start.getTime() - Date.now() >= getMinAdvanceBookingMs();
}

export function getAdvanceBookingErrorMessage(): string {
  return `Reservations must be made at least ${MIN_ADVANCE_BOOKING_HOURS} hours before your start time (Minnesota time). For sooner bookings, please call (612) 331-1260.`;
}
