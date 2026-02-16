# Korea Restaurant Karaoke Reservation System

A Next.js karaoke reservation system for Korea Restaurant with admin dashboard for managing bookings.

## Features

- **Public Reservation System**: Customers can book karaoke rooms online
- **Admin Dashboard**: Staff can view, approve, and manage reservations
- **Email Notifications**: Automatic email confirmations for approved reservations
- **Date Validation**: Prevents same-day bookings (phone only)
- **Room Management**: Small rooms ($37/hr) and large room ($47/hr)
- **Secure Authentication**: Supabase Auth for admin access
- **Responsive Design**: Mobile-first design with Korea Restaurant aesthetic

## Tech Stack

- **Frontend**: Next.js 14, TypeScript, TailwindCSS
- **Backend**: Supabase (Database, Auth, Real-time)
- **Email**: Resend
- **Styling**: Custom CSS with black background and white outlines
- **Forms**: React Hook Form with Zod validation

## Setup Instructions

### 1. Environment Variables

Create a `.env.local` file in the root directory:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here

# Email Configuration (Resend)
RESEND_API_KEY=your_resend_api_key_here

# App Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_RESTAURANT_PHONE=(612) 331-1260
```

### 2. Supabase Setup

1. Create a new Supabase project
2. Run the SQL migration from `supabase/migrations/001_initial_schema.sql`
3. Enable Row Level Security (RLS) on all tables
4. Set up authentication providers
5. Create admin users in the `admins` table

### 3. Install Dependencies

```bash
npm install
```

### 4. Run Development Server

```bash
npm run dev
```

Visit `http://localhost:3000` to see the application.

## Database Schema

### Tables

- **rooms**: Room information (3 small, 1 large)
- **reservations**: Customer reservations with status tracking
- **settings**: Business rules and configuration
- **admins**: Admin user management
- **audit_logs**: Admin action tracking

### Key Features

- Overlap prevention for reservations
- Automatic timestamp updates
- Row Level Security for data protection

### Availability Calculation

- **Source of truth**: Supabase DB only (not Google Calendar)
- **Logic**: Small 3실 / Large 1실 기준으로 각 방별 사용 여부 추적
- **예**: Large 1실 + Small 2실 사용 중이면 Small Room 3은 예약 가능

## Business Rules

### Booking Rules
- **Advance Booking**: 2-30 days in advance
- **Same-day Bookings**: Phone only (not allowed online)
- **Time Slots**: 
  - Weekdays: 30min, 1hr, 2hr sessions
  - Fri/Sat: Max 2 hours
- **Operating Hours**:
  - Mon-Wed: 11:00 AM – 8:00 PM
  - Thu: 11:00 AM – 11:00 PM
  - Fri-Sat: 11:00 AM – 1:00 AM
  - Sun: 5:00 PM – 11:00 PM

### Pricing
- Small Rooms: $37/hour (up to 4 people)
- Large Room: $47/hour (up to 8 people)

## Admin Access

1. Navigate to `/admin/login`
2. Use admin credentials created in Supabase
3. Access dashboard at `/admin/dashboard`

## Email Templates

The system includes two email templates:
- **Reservation Received**: Sent when a reservation is submitted
- **Reservation Confirmed**: Sent when admin approves a reservation

## API Routes

- `POST /api/reservations/update`: Update reservation status (admin only)

## Deployment

### Vercel (Recommended)

1. Connect your GitHub repository to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy automatically on push

### Other Platforms

Ensure you have:
- Node.js 18+ support
- Environment variables configured
- Supabase project accessible
- Resend API key configured

## Customization

### Styling
- Modify `src/app/globals.css` for global styles
- Update `tailwind.config.ts` for theme customization
- Components use Tailwind classes with custom CSS variables

### Business Rules
- Update `supabase/migrations/001_initial_schema.sql` for database changes
- Modify time slot generation in `ReservationForm.tsx`
- Update email templates in `src/lib/email.ts`

## Security

- Row Level Security enabled on all tables
- Admin routes protected by middleware
- Server-side validation for all API routes
- Secure authentication with Supabase Auth

## Support

For issues or questions:
- Check Supabase logs for database errors
- Verify environment variables are set correctly
- Ensure RLS policies are properly configured
- Check Resend API key and domain configuration

## License

Private project for Korea Restaurant.