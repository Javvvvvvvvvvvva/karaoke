-- Apply BEFORE deploying the application. All changes roll back on legacy conflicts.
BEGIN;
LOCK TABLE public.reservations IN ACCESS EXCLUSIVE MODE;
DROP TRIGGER IF EXISTS check_reservation_overlap_trigger ON public.reservations;

-- Preserve existing assignments; provisionally assign future unassigned bookings.
-- If the legacy schedule cannot fit without moving existing bookings, stop for review.
DO $$
DECLARE booking RECORD; chosen UUID;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.reservations a JOIN public.reservations b
      ON a.id < b.id AND a.room_id = b.room_id
      AND a.start_time < b.end_time AND a.end_time > b.start_time
    WHERE a.status IN ('pending', 'approved') AND b.status IN ('pending', 'approved')
      AND a.end_time > now() AND b.end_time > now()
  ) THEN
    RAISE EXCEPTION 'Existing future room assignments overlap; resolve before migration';
  END IF;
  FOR booking IN SELECT * FROM public.reservations
    WHERE status IN ('pending', 'approved') AND room_id IS NULL AND end_time > now()
    ORDER BY start_time, end_time DESC, id
  LOOP
    SELECT rm.id INTO chosen FROM public.rooms rm
    WHERE rm.type = booking.requested_room_type AND NOT EXISTS (
      SELECT 1 FROM public.reservations r WHERE r.room_id = rm.id
        AND r.status IN ('pending', 'approved')
        AND r.start_time < booking.end_time AND r.end_time > booking.start_time
    ) ORDER BY rm.name, rm.id LIMIT 1;
    IF chosen IS NULL THEN
      RAISE EXCEPTION 'Cannot provisionally assign reservation %. Review legacy schedule first.', booking.id;
    END IF;
    UPDATE public.reservations SET room_id = chosen WHERE id = booking.id;
  END LOOP;
END $$;

-- Canonical availability predicate: one physical room free for the WHOLE interval.
-- Half-open intervals allow a new booking exactly when the previous one ends.
CREATE OR REPLACE FUNCTION public.available_reservation_rooms(
  p_room_type TEXT, p_start TIMESTAMPTZ, p_end TIMESTAMPTZ, p_exclude UUID DEFAULT NULL
) RETURNS SETOF public.rooms
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
  SELECT rm.* FROM public.rooms rm
  WHERE rm.type = p_room_type AND p_end > p_start
    AND NOT EXISTS (
      SELECT 1 FROM public.reservations r
      WHERE r.status IN ('pending', 'approved')
        AND (r.room_id = rm.id OR (r.room_id IS NULL AND r.requested_room_type = rm.type))
        AND r.id IS DISTINCT FROM p_exclude
        AND r.start_time < p_end AND r.end_time > p_start
    ) ORDER BY rm.name, rm.id;
$$;

CREATE OR REPLACE FUNCTION public.check_reservation_overlap()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE room_type TEXT; chosen UUID;
BEGIN
  IF NEW.end_time <= NEW.start_time THEN
    RAISE EXCEPTION 'End time must be after start time' USING ERRCODE = '22023';
  END IF;
  IF NEW.status NOT IN ('pending', 'approved') THEN RETURN NEW; END IF;
  IF NEW.room_id IS NOT NULL THEN
    SELECT type INTO room_type FROM public.rooms WHERE id = NEW.room_id;
    IF room_type IS NULL OR (NEW.requested_room_type IS NOT NULL AND NEW.requested_room_type <> room_type) THEN
      RAISE EXCEPTION 'Selected room does not match requested room type' USING ERRCODE = '22023';
    END IF;
  ELSE
    room_type := NEW.requested_room_type;
  END IF;
  -- Serialize creates/reassignments for this room type; query after acquiring locks.
  PERFORM id FROM public.rooms WHERE type = room_type ORDER BY id FOR UPDATE;
  SELECT id INTO chosen FROM public.available_reservation_rooms(room_type, NEW.start_time, NEW.end_time, NEW.id)
    WHERE NEW.room_id IS NULL OR id = NEW.room_id LIMIT 1;
  IF chosen IS NULL THEN
    RAISE EXCEPTION 'Rooms are fully booked for this time slot' USING ERRCODE = '23P01';
  END IF;
  NEW.room_id := chosen;
  NEW.requested_room_type := room_type;
  RETURN NEW;
END $$;

CREATE TRIGGER check_reservation_overlap_trigger
  BEFORE INSERT OR UPDATE OF room_id, requested_room_type, start_time, end_time, status
  ON public.reservations FOR EACH ROW EXECUTE FUNCTION public.check_reservation_overlap();

-- Retain the existing API signature. The trigger handles allocation and locking.
CREATE OR REPLACE FUNCTION public.create_reservation_safe(
  p_name TEXT, p_phone TEXT, p_dob DATE, p_start_time TIMESTAMPTZ,
  p_end_time TIMESTAMPTZ, p_guests INTEGER, p_requested_room_type TEXT,
  p_email TEXT DEFAULT NULL, p_notes TEXT DEFAULT NULL
) RETURNS SETOF public.reservations
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN QUERY INSERT INTO public.reservations
    (name, phone, email, dob, notes, start_time, end_time, guests, requested_room_type, status, source)
  VALUES (p_name, p_phone, NULLIF(TRIM(p_email), ''), p_dob, NULLIF(TRIM(p_notes), ''),
    p_start_time, p_end_time, p_guests, p_requested_room_type, 'pending', 'web') RETURNING *;
END $$;

CREATE OR REPLACE FUNCTION public.approve_reservation_safe(p_reservation_id UUID, p_room_id UUID)
RETURNS SETOF public.reservations
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- Only one caller can change pending -> approved. The trigger rechecks the room.
  RETURN QUERY UPDATE public.reservations SET status = 'approved', room_id = p_room_id
    WHERE id = p_reservation_id AND status = 'pending' RETURNING *;
END $$;

-- One RPC per daily view, using exactly the same predicate as create/approve.
CREATE OR REPLACE FUNCTION public.reservation_availability_slots(
  p_room_type TEXT, p_start TIMESTAMPTZ, p_end TIMESTAMPTZ, p_exclude UUID DEFAULT NULL
) RETURNS TABLE(slot_start TIMESTAMPTZ, slot_end TIMESTAMPTZ, room_id UUID, room_name TEXT, available BOOLEAN)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
  SELECT s, LEAST(s + interval '30 minutes', p_end), rm.id, rm.name,
    EXISTS (SELECT 1 FROM public.available_reservation_rooms(
      p_room_type, s, LEAST(s + interval '30 minutes', p_end), p_exclude
    ) free WHERE free.id = rm.id)
  FROM generate_series(p_start, p_end - interval '1 microsecond', interval '30 minutes') s
  CROSS JOIN public.rooms rm
  WHERE rm.type = p_room_type AND p_end > p_start AND p_end - p_start <= interval '2 days'
  ORDER BY s, rm.name, rm.id;
$$;

REVOKE ALL ON FUNCTION public.available_reservation_rooms(TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reservation_availability_slots(TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_reservation_safe(TEXT, TEXT, DATE, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.approve_reservation_safe(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.available_reservation_rooms(TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.reservation_availability_slots(TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_reservation_safe(TEXT, TEXT, DATE, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.approve_reservation_safe(UUID, UUID) TO service_role;
COMMIT;
