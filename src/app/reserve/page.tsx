'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ReservationForm from '@/components/ReservationForm';
import { supabase } from '@/lib/supabase';
import { ReservationForm as ReservationFormType } from '@/components/ReservationForm';

export default function ReservePage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const router = useRouter();

  const handleSubmit = async (data: ReservationFormType) => {
    setIsSubmitting(true);
    
    try {
      if (!supabase) {
        throw new Error('Database connection not available. Please try again later.');
      }

      // Determine room type from explicit user selection
      const roomType = (data as any)?.selectedRoom === 'large' ? 'large' : 'small';
      
      // Get available room of the selected type
      const { data: rooms, error: roomsError } = await supabase
        .from('rooms')
        .select('*')
        .eq('type', roomType);

      if (roomsError) {
        throw new Error('Failed to fetch available rooms');
      }

      if (!rooms?.length) {
        throw new Error(`No available rooms of type '${roomType}'`);
      }

      // Helper: build America/Chicago offset string (-05:00/-06:00) for the given date
      const getChicagoOffset = (yyyyMmDd: string): string => {
        // 00:00Z 기준으로 Chicago 시각의 오프셋을 계산해, DST 여부에 따라 -05:00 또는 -06:00을 반환
        const probeUtc = new Date(`${yyyyMmDd}T00:00:00Z`);
        const chicagoParts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Chicago',
          hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
          year: 'numeric', month: '2-digit', day: '2-digit'
        }).formatToParts(probeUtc);
        const toNum = (t: string | undefined) => (t ? parseInt(t, 10) : 0);
        const y = toNum(chicagoParts.find(p => p.type==='year')?.value);
        const m = toNum(chicagoParts.find(p => p.type==='month')?.value) - 1;
        const d = toNum(chicagoParts.find(p => p.type==='day')?.value);
        const hh = toNum(chicagoParts.find(p => p.type==='hour')?.value);
        const mm = toNum(chicagoParts.find(p => p.type==='minute')?.value);
        const ss = toNum(chicagoParts.find(p => p.type==='second')?.value);
        const chicagoAtProbeInstant = Date.UTC(y, m, d, hh, mm, ss);
        const offsetMinutes = Math.round((chicagoAtProbeInstant - probeUtc.getTime()) / 60000);
        const sign = offsetMinutes >= 0 ? '+' : '-';
        const abs = Math.abs(offsetMinutes);
        const offH = String(Math.floor(abs / 60)).padStart(2, '0');
        const offM = String(abs % 60).padStart(2, '0');
        return `${sign}${offH}:${offM}`;
      };

      const offset = getChicagoOffset(data.date);

      // Create reservation
      const reservationData = {
        room_id: rooms[0].id,
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        dob: data.dob,
        notes: data.notes || null,
        start_time: `${data.date}T${data.startTime}:00${offset}`,
        end_time: `${data.date}T${data.endTime}:00${offset}`,
        status: 'pending',
        source: 'web',
        guests: data.guests,
      };

      const { error } = await supabase
        .from('reservations')
        .insert(reservationData);

      if (error) {
        throw error;
      }

      setIsSuccess(true);
    } catch (error: any) {
      console.error('Error creating reservation:', error);
      alert(`There was an error creating your reservation: ${error.message || 'Please try again.'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-2xl p-8 w-full max-w-md text-center">
          <div className="mb-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-serif text-gray-800 mb-2">Reservation Request Sent</h1>
            <p className="text-gray-600">
              Thank you for your reservation request! We've received your booking and will review it shortly. 
              You'll receive an email confirmation once your reservation is approved by our staff.
            </p>
          </div>
          
          <div className="mb-6">
            <Link 
              href="/"
              className="inline-block bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-6 py-3 rounded-lg hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold"
            >
              Return Home
            </Link>
          </div>
          
          <div className="text-sm text-gray-500">
            <p>Need immediate assistance? Call us at (612) 331-1260</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 flex flex-col">
      {/* Header */}
      <div className="bg-black/20 backdrop-blur-sm">
        <div className="px-6 lg:px-12">
          <div className="flex justify-between items-center py-8 lg:py-12">
            <div>
              <Link href="/" className="text-white hover:text-gray-200 transition-colors">
                <h1 className="text-3xl lg:text-5xl font-serif">KOREA RESTAURANT</h1>
                <p className="text-base lg:text-xl text-gray-300">KARAOKE</p>
              </Link>
            </div>
            <Link 
              href="/"
              className="text-white hover:text-gray-200 transition-colors text-lg lg:text-2xl"
            >
              ← Back to Home
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 px-6 lg:px-12 py-8 lg:py-12">
        <div className="text-center mb-8 lg:mb-12">
          <h1 className="text-4xl lg:text-6xl xl:text-7xl font-serif text-white mb-4 lg:mb-6">
            Make a Reservation
          </h1>
          <p className="text-lg lg:text-2xl xl:text-3xl text-gray-200 max-w-4xl mx-auto leading-relaxed">
            Book your karaoke room for the perfect night out. All reservations require approval and will be confirmed via email.
          </p>
        </div>

        {isSubmitting && (
          <div className="text-center mb-8">
            <div className="inline-flex items-center bg-white/10 backdrop-blur-sm rounded-lg px-6 py-3 text-white">
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Processing...
            </div>
          </div>
        )}

        <ReservationForm onSubmit={handleSubmit} isSubmitting={isSubmitting} />
      </div>

      {/* Footer */}
      <div className="mt-auto bg-black/20 backdrop-blur-sm border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="text-center">
            <h3 className="text-base sm:text-lg font-semibold text-white mb-2">Important Notice</h3>
            <p className="text-sm sm:text-base text-gray-200">
              Same-day and next-day bookings are only accepted by phone. Please call (612) 331-1260 for immediate reservations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}