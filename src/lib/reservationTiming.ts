/** Minimum hours before start time that a reservation can be made (Minnesota / America/Chicago). */
export const MIN_ADVANCE_BOOKING_HOURS = 4;

/** Build America/Chicago offset string (-05:00 / -06:00) for a local date and time. */
export function getChicagoOffset(yyyyMmDd: string, hhMm: string): string {
  const [year, month, day] = yyyyMmDd.split('-').map(Number);
  const dateObj = new Date(year, month - 1, day);
  const dayOfWeek = dateObj.getDay();

  let isDST = false;
  if (month > 3 && month < 11) {
    isDST = true;
  } else if (month === 3) {
    const secondSunday = 8 + (7 - dayOfWeek) % 7;
    if (day > secondSunday || (day === secondSunday && parseInt(hhMm.split(':')[0], 10) >= 2)) {
      isDST = true;
    }
  } else if (month === 11) {
    const firstSunday = 1 + (7 - dayOfWeek) % 7;
    if (day < firstSunday || (day === firstSunday && parseInt(hhMm.split(':')[0], 10) < 2)) {
      isDST = true;
    }
  }

  const offsetHours = isDST ? -5 : -6;
  const sign = offsetHours >= 0 ? '+' : '-';
  const abs = Math.abs(offsetHours);
  return `${sign}${String(abs).padStart(2, '0')}:00`;
}

export function chicagoLocalToDate(date: string, time: string): Date {
  const offset = getChicagoOffset(date, time);
  return new Date(`${date}T${time}:00${offset}`);
}

export function getChicagoNow(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' }));
}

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
