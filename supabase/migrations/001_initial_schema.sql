-- Enable RLS (Row Level Security)
--ALTER DATABASE postgres SET "app.jwt_secret" TO 'your-jwt-secret';

-- Create rooms table
CREATE TABLE rooms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('small', 'large')),
  capacity INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create reservations table
CREATE TABLE reservations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  dob DATE NOT NULL,
  notes TEXT,
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  end_time TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'phone')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create settings table
CREATE TABLE settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_window_min_days INTEGER NOT NULL DEFAULT 2,
  booking_window_max_days INTEGER NOT NULL DEFAULT 30,
  fri_sat_max_hours INTEGER NOT NULL DEFAULT 2,
  business_hours_json JSONB NOT NULL,
  pricing_json JSONB NOT NULL,
  policy_text TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create admins table
CREATE TABLE admins (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager')),
  last_login_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create audit_logs table for tracking admin actions
CREATE TABLE audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  reservation_id UUID REFERENCES reservations(id) ON DELETE SET NULL,
  details JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Public access policies for reservations (read-only for public)
CREATE POLICY "Public can view confirmed reservations" ON reservations
  FOR SELECT USING (status = 'confirmed');

-- Admin policies (will be set up after auth is configured)
CREATE POLICY "Admins can manage reservations" ON reservations
  FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage rooms" ON rooms
  FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage settings" ON settings
  FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage admins" ON admins
  FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can view audit logs" ON audit_logs
  FOR SELECT USING (auth.role() = 'authenticated');

-- Insert default rooms
INSERT INTO rooms (name, type, capacity) VALUES
  ('Small Room 1', 'small', 4),
  ('Small Room 2', 'small', 4),
  ('Small Room 3', 'small', 4),
  ('Large Room 1', 'large', 8);

-- Insert default settings
INSERT INTO settings (
  booking_window_min_days,
  booking_window_max_days,
  fri_sat_max_hours,
  business_hours_json,
  pricing_json,
  policy_text
) VALUES (
  2,
  30,
  2,
  '{
    "monday": {"open": "11:00", "close": "20:00"},
    "tuesday": {"open": "11:00", "close": "20:00"},
    "wednesday": {"open": "11:00", "close": "20:00"},
    "thursday": {"open": "11:00", "close": "23:00"},
    "friday": {"open": "11:00", "close": "01:00"},
    "saturday": {"open": "11:00", "close": "01:00"},
    "sunday": {"open": "17:00", "close": "23:00"}
  }',
  '{"small": 37, "large": 47}',
  'By making a reservation, you agree to our terms and conditions. You are responsible for any damages or cleaning fees. Cancellations must be made at least 24 hours in advance. Same-day bookings are only accepted by phone.'
);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_reservations_updated_at BEFORE UPDATE ON reservations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_settings_updated_at BEFORE UPDATE ON settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create function to check for overlapping reservations
CREATE OR REPLACE FUNCTION check_reservation_overlap()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM reservations 
    WHERE room_id = NEW.room_id 
    AND status IN ('pending', 'confirmed')
    AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    AND (
      (NEW.start_time < end_time AND NEW.end_time > start_time)
    )
  ) THEN
    RAISE EXCEPTION 'Reservation overlaps with existing booking';
  END IF;
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to prevent overlapping reservations
CREATE TRIGGER check_reservation_overlap_trigger
  BEFORE INSERT OR UPDATE ON reservations
  FOR EACH ROW EXECUTE FUNCTION check_reservation_overlap();
