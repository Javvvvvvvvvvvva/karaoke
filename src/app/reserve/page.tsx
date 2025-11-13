'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ReservationForm from '@/components/ReservationForm';
import { ReservationForm as ReservationFormType } from '@/components/ReservationForm';

export default function ReservePage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const router = useRouter();

  const handleSubmit = async (data: ReservationFormType) => {
    setIsSubmitting(true);
    
    try {
      // Determine room type from explicit user selection
      const roomType = (data as any)?.selectedRoom === 'large' ? 'large' : 'small';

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

      // Calculate end date (handle midnight crossing)
      const [startHour, startMin] = data.startTime.split(':').map(Number);
      const [endHour, endMin] = data.endTime.split(':').map(Number);
      
      const startMinutes = startHour * 60 + startMin;
      const endMinutes = endHour * 60 + endMin;
      
      // If end time is earlier than start time, it's the next day
      let endDate = data.date;
      if (endMinutes < startMinutes) {
        const dateObj = new Date(data.date);
        dateObj.setDate(dateObj.getDate() + 1);
        endDate = dateObj.toISOString().split('T')[0];
      }

      // Create reservation via API (with validation)
      const reservationData = {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        dob: data.dob,
        notes: data.notes || null,
        start_time: `${data.date}T${data.startTime}:00${offset}`,
        end_time: `${endDate}T${data.endTime}:00${offset}`,
        guests: data.guests,
        requested_room_type: roomType,
      };

      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reservationData),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create reservation');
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
          <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center py-4 lg:py-6">
            <div>
              <Link href="/" className="text-white hover:text-gray-200 transition-colors">
                <h1 className="text-3xl lg:text-5xl font-serif">KOREA RESTAURANT</h1>
                <p className="text-base lg:text-xl text-gray-300">KARAOKE</p>
              </Link>
            </div>
            <Link 
              href="/"
              className="text-white hover:text-gray-200 transition-colors text-lg lg:text-2xl self-end sm:self-auto"
            >
              ← Back to Home
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 px-6 lg:px-12 xl:px-16 py-4 lg:py-6 flex flex-col items-center justify-center">
        <div className="w-full max-w-[1400px]">
          <div className="text-center mb-6 lg:mb-8 flex flex-col items-center">
            <h1 className="text-3xl lg:text-5xl xl:text-6xl font-serif text-white mb-4 lg:mb-5 text-center w-full">
              Make a Reservation
            </h1>
            <p className="text-base lg:text-lg xl:text-xl text-gray-200 max-w-4xl leading-relaxed text-center w-full px-4">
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
      </div>

      {/* Footer */}
      <div className="mt-auto bg-black/20 backdrop-blur-sm border-t border-white/10">
        <div className="flex justify-center items-center w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-5 lg:py-6">
          <div className="text-center w-full max-w-5xl">
            <h3 className="text-lg sm:text-xl lg:text-2xl xl:text-3xl font-semibold text-white mb-2 lg:mb-3 text-center">Important Notice</h3>
            <p className="text-sm sm:text-base lg:text-lg xl:text-xl text-gray-200 leading-relaxed text-center mx-auto">
              Same-day and next-day bookings are only accepted by phone. Please call <span className="text-yellow-500 font-mono">(612) 331-1260</span> for immediate reservations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}