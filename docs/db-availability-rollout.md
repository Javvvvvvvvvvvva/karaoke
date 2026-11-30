# DB availability and Chicago time rollout

## Behavior

- Supabase is the only source of room availability. Calendar-only events do not block rooms; enter phone/walk-in reservations in the database.
- Every new pending reservation receives a provisional physical room. This is a capacity hold, not payment confirmation or approval. Staff can choose another free room of the same type on approval.
- `available_reservation_rooms` is the common full-interval predicate for the daily view, room selection, creation trigger, and approval trigger. It includes pending and approved reservations, excludes the reservation being edited, and uses half-open intervals.
- Room counts and IDs come from `rooms`, not hardcoded room names or capacities.
- Approval is an atomic pending-to-approved transition. Google Calendar receives the result afterward. A calendar failure returns a warning while retaining the DB booking; calendar retries/background delivery remain a separate follow-up.
- Instants are sent/stored in UTC. Local date conversions use the IANA `America/Chicago` zone via Temporal. DST gaps and repeated local times are rejected rather than silently shifted. Date filters are midnight-to-next-midnight, not fixed 24-hour windows.
- The old timezone repair endpoint no longer reinterprets existing instants. Historical incorrect bookings require comparison with original customer records; this release does not guess or shift their timestamps.

## Deploy order

1. Back up the production database and rehearse `supabase/migrations/006_db_room_availability.sql` on a staging copy.
2. Pause reservation writes during rollout. Apply migration **006 before deploying the application**. The new application requires its RPC functions; it deliberately fails closed if they are absent.
3. The migration preserves assigned rooms and all timestamps, and assigns only future/current unassigned pending/approved reservations. It holds a table lock during this work. Existing future conflicts, or a legacy schedule that cannot be provisionally assigned without moving existing bookings, cause the whole migration to roll back. Review those reservations and retry; do not bypass the checks. This backfill is conservative, not a schedule rearrangement optimizer.
4. Deploy this application revision. Verify customer availability, a test pending hold, approval, cancellation/released capacity, overnight duration, and summer/winter date filters in staging before resuming production writes.
5. Check calendar warnings. Any appointments recorded only in Google Calendar must be added as DB reservations before reopening booking.

## Validation

`npm test` runs actual PostgreSQL SQL in PGlite and time/availability regression tests. PGlite runs one database connection: it verifies SQL behavior and rollback, but is not a multi-connection concurrency/load test. Before production, use two staging connections to race overlapping creates and room reassignment/approval; only available physical rooms may be committed. Rejected/deadlocked transactions should be retried by the caller after refreshing availability.

`TZ=Asia/Seoul node --import tsx --test tests/time.test.ts` checks that conversions do not depend on the host timezone.

This change does not implement the separate administrator authentication, payment expiration, or wider booking-policy validation work identified in the review.
