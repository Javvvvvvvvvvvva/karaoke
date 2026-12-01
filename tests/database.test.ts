import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

let db: PGlite;
let small: string[];
let large: string;
const migration = readFileSync('supabase/migrations/006_db_room_availability.sql', 'utf8');
async function baseline() {
  const instance = new PGlite();
  await instance.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'service_role'::text $$;`);
  await instance.exec(await readFile('supabase/migrations/001_initial_schema.sql', 'utf8'));
  await instance.exec(await readFile('supabase/migrations/005_create_reservation_safe.sql', 'utf8'));
  return instance;
}
before(async () => {
  db = await baseline();
  await db.exec(migration);
  const { rows } = await db.query<{id:string;type:string}>('select id, type from rooms order by name');
  small = rows.filter(r => r.type === 'small').map(r => r.id);
  large = rows.find(r => r.type === 'large')!.id;
});
after(async () => { await db.close(); });
beforeEach(async () => { await db.exec('DELETE FROM reservations'); });
async function book(start: number, end: number, roomId?: string, type = 'small') {
  const { rows } = await db.query<{id:string;room_id:string}>(`INSERT INTO reservations
    (name, phone, dob, start_time, end_time, guests, requested_room_type, room_id)
    VALUES ('Test', '6125550123', '1990-01-01', $1, $2, 2, $3, $4) RETURNING id, room_id`,
    [`2099-01-01T${start}:00:00Z`, `2099-01-01T${end}:00:00Z`, type, roomId || null]);
  return rows[0];
}
async function available(start: number, end: number, exclude: string | null = null) {
  return (await db.query<{id:string}>(`select id from available_reservation_rooms('small', $1, $2, $3)`,
    [`2099-01-01T${start}:00:00Z`, `2099-01-01T${end}:00:00Z`, exclude])).rows;
}
test('three consecutive reservations in one room do not block two empty rooms', async () => {
  await book(18,19,small[0]); await book(19,20,small[0]); await book(20,21,small[0]);
  assert.equal((await available(18,21)).length, 2);
  const next = await book(18,21);
  assert.notEqual(next.room_id, small[0]);
});
test('pending holds allocate physical rooms; fourth overlapping booking is rejected', async () => {
  const bookings = [await book(18,20), await book(18,20), await book(18,20)];
  assert.equal(new Set(bookings.map(b => b.room_id)).size, 3);
  assert.equal((await available(18,20)).length, 0);
  await assert.rejects(book(18,20), /fully booked/);
});
test('the selected room must stay free for the entire window', async () => {
  await book(18,19,small[0]); await book(19,20,small[1]); await book(20,21,small[2]);
  assert.equal((await available(18,21)).length, 0);
  await assert.rejects(book(18,21), /fully booked/);
  assert.equal((await available(18,19)).length, 2);
});
test('approval excludes its own hold and is a one-time pending transition', async () => {
  const booking = await book(18,20);
  assert.ok((await available(18,20,booking.id)).some(r => r.id === booking.room_id));
  const approve = () => db.query(`select * from approve_reservation_safe($1,$2)`, [booking.id,booking.room_id]);
  assert.equal((await approve()).rows.length,1);
  assert.equal((await approve()).rows.length,0);
});
test('approval cannot take another occupied room or change room type', async () => {
  const first = await book(18,20,small[0]); await book(18,20,small[1]);
  await assert.rejects(db.query('select * from approve_reservation_safe($1,$2)', [first.id,small[1]]), /fully booked/);
  await assert.rejects(db.query('select * from approve_reservation_safe($1,$2)', [first.id,large]), /room type/);
});
test('cancellation releases a hold and cannot be approved', async () => {
  const booking = await book(18,20,large,'large');
  await db.query("update reservations set status='cancelled' where id=$1",[booking.id]);
  assert.equal((await db.query('select * from approve_reservation_safe($1,$2)',[booking.id,large])).rows.length,0);
  await book(18,20,large,'large');
});
test('creation RPC and daily slots use the same physical-room availability', async () => {
  const {rows} = await db.query<{room_id:string}>(`select * from create_reservation_safe('RPC','6125550123','1990-01-01','2099-01-01T18:00Z','2099-01-01T20:00Z',2,'large')`);
  assert.equal(rows[0].room_id,large);
  const slots = await db.query<{available:boolean}>(`select * from reservation_availability_slots('large','2099-01-01T18:00Z','2099-01-01T21:00Z')`);
  assert.deepEqual(slots.rows.map(s=>s.available),[false,false,false,false,true,true]);
});
test('nonpositive intervals are rejected and midnight boundaries are half open', async () => {
  await assert.rejects(book(18,18), /End time/);
  await db.query(`insert into reservations(name,phone,dob,guests,requested_room_type,start_time,end_time)
    values ('Night','6125550123','1990-01-01',2,'large','2099-01-01T23:00Z','2099-01-02T00:00Z')`);
  const {rows} = await db.query(`select * from available_reservation_rooms('large','2099-01-02T00:00Z','2099-01-02T01:00Z')`);
  assert.equal(rows.length,1);
});
test('migration backfills future holds but leaves historical dates and times intact', async () => {
  const legacy = await baseline();
  try {
    await legacy.exec(`insert into reservations(name,phone,dob,guests,requested_room_type,start_time,end_time)
      values ('Legacy','6125550123','1990-01-01',2,'large','2099-01-01T18:00Z','2099-01-01T19:00Z')`);
    await legacy.exec(migration);
    const { rows } = await legacy.query<{room_id:string;start_time:Date}>('select room_id,start_time from reservations');
    assert.ok(rows[0].room_id);
    assert.equal(rows[0].start_time.toISOString(),'2099-01-01T18:00:00.000Z');
  } finally { await legacy.close(); }
});
test('legacy room conflicts stop migration instead of silently moving reservations', async () => {
  const legacy = await baseline();
  try {
    await legacy.exec(`alter table reservations disable trigger check_reservation_overlap_trigger;
      insert into reservations(name,phone,dob,guests,requested_room_type,room_id,start_time,end_time)
      select 'Conflict','6125550123','1990-01-01',2,'large',id,'2099-01-01T18:00Z','2099-01-01T20:00Z'
      from rooms cross join generate_series(1,2) where type='large';
      alter table reservations enable trigger check_reservation_overlap_trigger;`);
    await assert.rejects(legacy.exec(migration), /overlap/);
    await legacy.exec('ROLLBACK');
    assert.equal((await legacy.query('select * from reservations')).rows.length,2);
    assert.equal((await legacy.query("select * from pg_trigger where tgname='check_reservation_overlap_trigger'")).rows.length,1);
  } finally { await legacy.close(); }
});
