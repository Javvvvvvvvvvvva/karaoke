export interface Room {
  id: string
  name: string
  type: 'small' | 'large'
  capacity: number
  created_at: string
}

export interface Reservation {
  id: string
  room_id: string | null
  name: string
  phone: string
  email?: string
  dob: string
  notes?: string
  start_time: string
  end_time: string
  status: 'pending' | 'approved' | 'cancelled'
  source: 'web' | 'phone'
  guests: number
  requested_room_type?: 'small' | 'large'
  calendar_event_id?: string
  created_at: string
  updated_at: string
  room?: Room
}

export interface Admin {
  id: string
  email: string
  role: 'owner' | 'manager'
  last_login_at?: string
  created_at: string
}

export interface Settings {
  id: string
  booking_window_min_days: number
  booking_window_max_days: number
  fri_sat_max_hours: number
  business_hours_json: Record<string, { open: string; close: string }>
  pricing_json: { small: number; large: number }
  policy_text: string
  updated_at: string
}

export interface BusinessHours {
  monday: { open: string; close: string }
  tuesday: { open: string; close: string }
  wednesday: { open: string; close: string }
  thursday: { open: string; close: string }
  friday: { open: string; close: string }
  saturday: { open: string; close: string }
  sunday: { open: string; close: string }
}

export interface Pricing {
  small: number
  large: number
}

export interface Announcement {
  id: string
  title: string
  message: string
  is_active: boolean
  start_date?: string
  end_date?: string
  display_order?: number
  created_at: string
  updated_at: string
}

export interface BlockedDate {
  id: string
  date: string
  reason?: string
  created_at: string
  updated_at: string
}
