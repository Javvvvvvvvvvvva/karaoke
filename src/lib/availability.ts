import { Temporal } from '@js-temporal/polyfill';
import { CHICAGO_TIME_ZONE } from './chicagoTime';

export type AvailabilitySlot = {
  slot_start: string;
  slot_end: string;
  room_id: string;
  room_name: string;
  available: boolean;
};
type TimeRange = { startTime: string; endTime: string };

/** Keep after-midnight times ordered (24:00, 25:00) within the business date. */
function businessTime(iso: string, date: string): string {
  const local = Temporal.Instant.from(iso).toZonedDateTimeISO(CHICAGO_TIME_ZONE);
  const days = Temporal.PlainDate.from(date).until(local.toPlainDate()).days;
  return `${String(local.hour + days * 24).padStart(2, '0')}:${String(local.minute).padStart(2, '0')}`;
}

function ranges(slots: AvailabilitySlot[], date: string): TimeRange[] {
  const merged: Array<{ start: string; end: string }> = [];
  for (const slot of slots) {
    const previous = merged.at(-1);
    if (previous && Date.parse(previous.end) === Date.parse(slot.slot_start)) {
      previous.end = slot.slot_end;
    } else {
      merged.push({ start: slot.slot_start, end: slot.slot_end });
    }
  }
  return merged.map(({ start, end }) => ({ startTime: businessTime(start, date), endTime: businessTime(end, date) }));
}

export function availabilityResponse(slots: AvailabilitySlot[], date: string) {
  const ordered = [...slots].sort((a, b) => Date.parse(a.slot_start) - Date.parse(b.slot_start));
  const byRoom = new Map<string, AvailabilitySlot[]>();
  const byTime = new Map<string, AvailabilitySlot[]>();
  for (const slot of ordered) {
    byRoom.set(slot.room_id, [...(byRoom.get(slot.room_id) || []), slot]);
    byTime.set(slot.slot_start, [...(byTime.get(slot.slot_start) || []), slot]);
  }
  return {
    busySlots: ranges([...byTime.values()].filter(group => group.every(s => !s.available)).map(group => group[0]), date),
    roomAvailability: Object.fromEntries([...byRoom].map(([id, roomSlots]) => [id, ranges(roomSlots.filter(s => s.available), date)])),
  };
}

/** Longest continuous free interval in ONE room, never a union across rooms. */
export function maxContinuousMinutes(rooms: Record<string, TimeRange[]> | null, time: string): number {
  const minutes = (value: string) => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };
  const start = minutes(time);
  return Math.max(0, ...Object.values(rooms || {}).flatMap(ranges => ranges.map(range =>
    start >= minutes(range.startTime) && start < minutes(range.endTime) ? minutes(range.endTime) - start : 0
  )));
}
