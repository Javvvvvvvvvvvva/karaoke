import test from 'node:test';
import assert from 'node:assert/strict';
import { chicagoDayBounds, chicagoDate, chicagoLocalToDate, reservationWindow } from '../src/lib/chicagoTime';
import { availabilityResponse, maxContinuousMinutes } from '../src/lib/availability';

test('Chicago conversion uses real DST rules in March and November', () => {
  assert.equal(chicagoLocalToDate('2026-03-10', '18:00').toISOString(), '2026-03-10T23:00:00.000Z');
  assert.equal(chicagoLocalToDate('2026-11-03', '18:00').toISOString(), '2026-11-04T00:00:00.000Z');
  assert.equal(chicagoLocalToDate('2026-01-15', '18:00').toISOString(), '2026-01-16T00:00:00.000Z');
});
test('DST transition days have 23 or 25 hours; gaps and ambiguous times are rejected', () => {
  for (const [date, hours] of [['2026-03-08', 23], ['2026-11-01', 25]] as const) {
    const { start, end } = chicagoDayBounds(date);
    assert.equal((Date.parse(end) - Date.parse(start)) / 3600000, hours);
  }
  assert.throws(() => chicagoLocalToDate('2026-03-08', '02:30'));
  assert.throws(() => chicagoLocalToDate('2026-11-01', '01:30'));
});
test('overnight booking crosses local date, including year boundary', () => {
  assert.deepEqual(reservationWindow('2026-12-31', '23:30', '01:00'), {
    start: '2027-01-01T05:30:00.000Z', end: '2027-01-01T07:00:00.000Z',
  });
  assert.equal(chicagoDate('2026-07-02T03:00:00Z'), '2026-07-01');
  assert.throws(() => reservationWindow('2026-07-01', '12:00', '12:00'));
  assert.throws(() => chicagoDayBounds('2026-02-30'));
});
test('elapsed duration resolves the repeated fall-back closing time', () => {
  assert.deepEqual(reservationWindow('2026-10-31', '23:00', '01:00', 120), {
    start: '2026-11-01T04:00:00.000Z', end: '2026-11-01T06:00:00.000Z',
  });
  assert.throws(() => reservationWindow('2026-07-01', '18:00', '20:00', 60));
});
test('room availability remains continuous over midnight without doubling the next-day offset', () => {
  const rows = [0, 1, 2].map(i => ({ slot_start: new Date(Date.parse('2026-07-02T04:30Z') + i * 1800000).toISOString(),
    slot_end: new Date(Date.parse('2026-07-02T05:00Z') + i * 1800000).toISOString(), room_id: 'one', room_name: 'Small Room 1', available: true }));
  const result = availabilityResponse(rows, '2026-07-01');
  assert.deepEqual(result.roomAvailability.one, [{ startTime: '23:30', endTime: '25:00' }]);
  assert.equal(maxContinuousMinutes(result.roomAvailability, '23:30'), 90);
});
test('separate rooms cannot be combined into one continuous booking', () => {
  assert.equal(maxContinuousMinutes({ one: [{ startTime: '18:00', endTime: '19:00' }], two: [{ startTime: '19:00', endTime: '20:00' }] }, '18:00'), 60);
  assert.equal(maxContinuousMinutes(null, '18:00'), 0);
});
