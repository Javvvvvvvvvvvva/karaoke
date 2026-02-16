-- Prevent duplicate/overlapping reservations: single transaction with row locking
-- When two requests overlap, the second waits for the first to commit, then sees full capacity

CREATE OR REPLACE FUNCTION create_reservation_safe(
  p_name TEXT,
  p_phone TEXT,
  p_dob DATE,
  p_start_time TIMESTAMPTZ,
  p_end_time TIMESTAMPTZ,
  p_guests INTEGER,
  p_requested_room_type TEXT,
  p_email TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS SETOF reservations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  overlap_count INTEGER;
  capacity INTEGER;
BEGIN
  -- Lock rooms of this type so concurrent creates serialize (prevents two requests both seeing 0 overlap)
  PERFORM id FROM rooms WHERE type = p_requested_room_type FOR UPDATE;

  -- Lock overlapping reservation rows for consistent count (OF r = lock only reservations, not joined rooms)
  PERFORM r.id
  FROM reservations r
  LEFT JOIN rooms rm ON r.room_id = rm.id
  WHERE (rm.type = p_requested_room_type OR r.requested_room_type = p_requested_room_type)
    AND r.status IN ('pending', 'approved')
    AND r.start_time < p_end_time
    AND r.end_time > p_start_time
  FOR UPDATE OF r;

  -- Count overlapping reservations for this room type
  SELECT COUNT(*) INTO overlap_count
  FROM reservations r
  LEFT JOIN rooms rm ON r.room_id = rm.id
  WHERE (rm.type = p_requested_room_type OR r.requested_room_type = p_requested_room_type)
    AND r.status IN ('pending', 'approved')
    AND r.start_time < p_end_time
    AND r.end_time > p_start_time;

  IF p_requested_room_type = 'small' THEN
    capacity := 3;
  ELSIF p_requested_room_type = 'large' THEN
    capacity := 1;
  ELSE
    RAISE EXCEPTION 'Invalid room type: %', p_requested_room_type;
  END IF;

  IF overlap_count >= capacity THEN
    RAISE EXCEPTION 'All % rooms are fully booked for this time slot (including pending reservations).', p_requested_room_type;
  END IF;

  RETURN QUERY
  INSERT INTO reservations (name, phone, email, dob, notes, start_time, end_time, guests, requested_room_type, status, source)
  VALUES (
    p_name,
    p_phone,
    NULLIF(TRIM(p_email), ''),
    p_dob,
    NULLIF(TRIM(p_notes), ''),
    p_start_time,
    p_end_time,
    p_guests,
    p_requested_room_type,
    'pending',
    'web'
  )
  RETURNING *;
END;
$$;

-- Allow service role / API to call
GRANT EXECUTE ON FUNCTION create_reservation_safe(TEXT, TEXT, DATE, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, TEXT, TEXT, TEXT) TO service_role;
