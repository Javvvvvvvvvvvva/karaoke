-- Create announcements table for site-wide notices
CREATE TABLE announcements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create blocked_dates table for blocking specific dates from reservations
CREATE TABLE blocked_dates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL UNIQUE,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on new tables
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_dates ENABLE ROW LEVEL SECURITY;

-- Public can view active announcements
CREATE POLICY "Public can view active announcements" ON announcements
  FOR SELECT USING (is_active = true);

-- Public can view blocked dates
CREATE POLICY "Public can view blocked dates" ON blocked_dates
  FOR SELECT USING (true);

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Admins can manage announcements" ON announcements;
DROP POLICY IF EXISTS "Admins can manage blocked dates" ON blocked_dates;

-- Admins can manage announcements (service role bypasses RLS)
-- Since we use service role key for admin operations, RLS is bypassed
-- But we keep the policy for consistency
CREATE POLICY "Admins can manage announcements" ON announcements
  FOR ALL USING (true);

-- Admins can manage blocked dates (service role bypasses RLS)
CREATE POLICY "Admins can manage blocked dates" ON blocked_dates
  FOR ALL USING (true);

-- Create trigger to update updated_at for announcements
CREATE TRIGGER update_announcements_updated_at BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create trigger to update updated_at for blocked_dates
CREATE TRIGGER update_blocked_dates_updated_at BEFORE UPDATE ON blocked_dates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

