-- Add display_order column to announcements table for custom ordering
ALTER TABLE announcements
ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

-- Update existing announcements to have sequential order
UPDATE announcements
SET display_order = subquery.row_number
FROM (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at DESC) as row_number
  FROM announcements
) AS subquery
WHERE announcements.id = subquery.id;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_announcements_display_order ON announcements(display_order);




