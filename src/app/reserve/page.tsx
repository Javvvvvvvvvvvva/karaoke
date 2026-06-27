'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import ReservationForm from '@/components/ReservationForm';
import { ReservationForm as ReservationFormType, getPaymentBreakdown } from '@/components/ReservationForm';

type ReservationSuccessData = {
  name: string;
  dateLabel: string;
  depositAmount: number;
  dueAtVenue: number;
};

export default function ReservePage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successData, setSuccessData] = useState<ReservationSuccessData | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'venmo' | 'zelle' | null>(null);

  const handleSubmit = async (data: ReservationFormType) => {
    setIsSubmitting(true);

    try {
      // Determine room type from explicit user selection
      const roomType = (data as ReservationFormType)?.selectedRoom === 'large' ? 'large' : 'small';

      // Helper: build America/Chicago offset string (-05:00/-06:00) for the given date and time
      const getChicagoOffset = (yyyyMmDd: string, hhMm: string): string => {
        const [year, month, day] = yyyyMmDd.split('-').map(Number);
        const dateObj = new Date(year, month - 1, day);
        const monthNum = month;
        const dayNum = day;
        const dayOfWeek = dateObj.getDay();

        let isDST = false;
        if (monthNum > 3 && monthNum < 11) {
          isDST = true;
        } else if (monthNum === 3) {
          const secondSunday = 8 + (7 - dayOfWeek) % 7;
          if (dayNum > secondSunday || (dayNum === secondSunday && parseInt(hhMm.split(':')[0]) >= 2)) {
            isDST = true;
          }
        } else if (monthNum === 11) {
          const firstSunday = 1 + (7 - dayOfWeek) % 7;
          if (dayNum < firstSunday || (dayNum === firstSunday && parseInt(hhMm.split(':')[0]) < 2)) {
            isDST = true;
          }
        }

        const offsetHours = isDST ? -5 : -6;
        const sign = offsetHours >= 0 ? '+' : '-';
        const abs = Math.abs(offsetHours);
        return `${sign}${String(abs).padStart(2, '0')}:00`;
      };

      // Calculate end date (handle midnight crossing)
      const [startHour, startMin] = data.startTime.split(':').map(Number);
      const [endHour, endMin] = data.endTime.split(':').map(Number);

      const startMinutes = startHour * 60 + startMin;
      const endMinutes = endHour * 60 + endMin;

      let endDate = data.date;
      if (endMinutes < startMinutes) {
        const dateObj = new Date(data.date);
        dateObj.setDate(dateObj.getDate() + 1);
        endDate = dateObj.toISOString().split('T')[0];
      }

      const startOffset = getChicagoOffset(data.date, data.startTime);
      const endOffset = getChicagoOffset(endDate, data.endTime);

      const reservationData = {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        dob: data.dob,
        notes: data.notes || null,
        start_time: `${data.date}T${data.startTime}:00${startOffset}`,
        end_time: `${endDate}T${data.endTime}:00${endOffset}`,
        guests: data.guests,
        requested_room_type: roomType,
      };

      let response: Response;
      let result: { error?: string };

      try {
        response = await fetch('/api/reservations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(reservationData),
        });

        result = await response.json();
      } catch (fetchError: unknown) {
        if (fetchError instanceof TypeError && fetchError.message.includes('fetch')) {
          throw new Error('Network error: Please check your internet connection and try again.');
        }
        throw fetchError;
      }

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create reservation');
      }

      const duration = parseFloat(data.duration);
      const breakdown = getPaymentBreakdown(duration, data.selectedRoom);

      setSuccessData({
        name: data.name,
        dateLabel: format(parseISO(data.date), 'MMMM dd, yyyy'),
        depositAmount: breakdown.depositAmount,
        dueAtVenue: breakdown.dueAtVenue,
      });
      setIsSuccess(true);
      toast.success('Reservation submitted! Send your deposit to complete your booking.');
    } catch (error: unknown) {
      console.error('Error creating reservation:', error);

      let errorMessage = 'An error occurred while creating your reservation.';
      if (error instanceof Error && error.message) {
        if (error.message.includes('already reserved') || error.message.includes('reserved') || error.message.includes('booked')) {
          errorMessage = 'No rooms available for this time slot. Please select a different time.';
        } else if (error.message.includes('capacity') || error.message.includes('fully booked')) {
          errorMessage = 'All rooms are fully booked for this time slot. Please select a different time.';
        } else {
          errorMessage = error.message;
        }
      }

      toast.error(errorMessage, {
        duration: 5000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess && successData) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center p-4 py-12">
        <div className="bg-paper border border-line p-8 lg:p-12 w-full max-w-2xl">
          {/* Step 1: Submitted */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 border-2 border-red flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="font-sans text-[10px] tracking-[0.24em] uppercase text-red mb-2">Step 1 complete</p>
            <h1 className="font-display font-medium text-[28px] text-ink mb-3">Reservation submitted</h1>
            <p className="font-sans text-[14px] text-ink-2 leading-[1.6]">
              We&apos;ve received your booking for <strong className="text-ink">{successData.name}</strong> on{' '}
              <strong className="text-ink">{successData.dateLabel}</strong>.
              <br />
              One more step — send your deposit below to secure your room.
            </p>
          </div>

          {/* Step 2: Deposit */}
          <div className="bg-red/[0.06] border-2 border-red p-6 mb-6 text-left">
            <p className="font-sans text-[10px] tracking-[0.24em] uppercase text-red mb-2">Step 2 — send your deposit</p>
            <p className="font-sans text-[14px] text-ink-2 mb-4 leading-[1.6]">
              Send <strong className="text-ink">exactly this amount</strong> within 12 hours. Include your name and reservation date in the payment memo.
            </p>
            <div className="flex justify-between items-end gap-4 mb-4">
              <p className="font-sans text-[12px] text-ink-3 leading-[1.5]">
                Memo example:
                <br />
                <span className="text-ink-2">&quot;{successData.name} — {successData.dateLabel}&quot;</span>
              </p>
              <span className="font-display font-medium text-[44px] text-red leading-none shrink-0">
                ${successData.depositAmount.toFixed(2)}
              </span>
            </div>
            <p className="font-sans text-[12px] text-ink-3 border-t border-red/20 pt-3">
              Remaining balance at venue: ${successData.dueAtVenue.toFixed(2)} + tax (not due now)
            </p>
          </div>

          {/* Payment method */}
          <div className="mb-6 text-left">
            <div className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-4">Choose payment method</div>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setSelectedPaymentMethod('venmo')}
                className={`p-5 border text-left transition-colors ${
                  selectedPaymentMethod === 'venmo'
                    ? 'bg-ink text-bg border-ink'
                    : 'bg-paper border-line hover:border-line-2'
                }`}
              >
                <div className="font-display italic text-[18px]">Venmo</div>
                <div className={`font-sans text-[12px] mt-1 ${selectedPaymentMethod === 'venmo' ? 'text-bg/70' : 'text-ink-2'}`}>
                  @koreamn
                </div>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPaymentMethod('zelle')}
                className={`p-5 border text-left transition-colors ${
                  selectedPaymentMethod === 'zelle'
                    ? 'bg-ink text-bg border-ink'
                    : 'bg-paper border-line hover:border-line-2'
                }`}
              >
                <div className="font-display italic text-[18px]">Zelle</div>
                <div className={`font-sans text-[12px] mt-1 ${selectedPaymentMethod === 'zelle' ? 'text-bg/70' : 'text-ink-2'}`}>
                  SUHYA LLC
                </div>
              </button>
            </div>
          </div>

          {selectedPaymentMethod === 'venmo' && (
            <div className="bg-bg-2 border border-line p-6 mb-6 text-center">
              <div className="flex justify-center">
                <div className="bg-white p-3 max-w-[220px] w-full">
                  <Image
                    src="/deposit-venmo.png"
                    alt="Venmo QR Code — @koreamn"
                    width={500}
                    height={750}
                    className="w-full h-auto"
                    unoptimized
                  />
                </div>
              </div>
              <p className="font-sans text-[14px] text-ink-2 mt-4">
                Send to{' '}
                <a
                  href="https://account.venmo.com/u/koreamn"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-display text-ink hover:text-red underline transition-colors"
                >
                  @koreamn
                </a>
              </p>
            </div>
          )}

          {selectedPaymentMethod === 'zelle' && (
            <div className="bg-bg-2 border border-line p-6 mb-6 text-center">
              <div className="flex justify-center">
                <div className="bg-white p-3 max-w-[220px] w-full">
                  <Image
                    src="/deposit-zelle.png"
                    alt="Zelle QR Code — SUHYA LLC"
                    width={500}
                    height={800}
                    className="w-full h-auto"
                    unoptimized
                  />
                </div>
              </div>
              <p className="font-sans text-[14px] text-ink-2 mt-4">
                Scan with your banking app to pay <strong>SUHYA LLC</strong>
              </p>
            </div>
          )}

          {!selectedPaymentMethod && (
            <p className="font-sans text-[13px] text-ink-3 text-center mb-6">
              Select Venmo or Zelle above to see payment details.
            </p>
          )}

          <div className="bg-bg-2 border border-line p-5 mb-8 text-left space-y-3">
            <p className="font-sans text-[13px] text-ink-2 leading-[1.6]">
              <strong className="text-red">Deposit must be sent within 12 hours.</strong> Unpaid reservations will be automatically cancelled.
            </p>
            <p className="font-sans text-[13px] text-ink-2 leading-[1.6]">
              Can&apos;t pay via Venmo or Zelle? Call us at <strong>(612) 331-1260</strong> to arrange another method.
            </p>
            <p className="font-sans text-[12px] text-ink-3">
              Your reservation will be confirmed once we verify your deposit. You&apos;ll receive a Google Calendar invite by email.
            </p>
          </div>

          <div className="text-center">
            <Link
              href="/"
              className="inline-block bg-ink text-bg px-8 py-4 font-display italic text-[17px] hover:bg-red transition-colors"
            >
              Return Home
            </Link>
            <p className="font-sans text-[14px] text-ink-2 mt-8">
              Questions? Call <span className="font-display">(612) 331-1260</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg flex flex-col">
      {/* Header */}
      <header className="border-b border-line px-6 lg:px-12 xl:px-16 py-5">
        <div className="flex justify-between items-center">
          <Link href="/" className="flex items-center gap-4">
            <Image
              src="/korea-logo.png"
              alt="Korea Restaurant Karaoke"
              width={230}
              height={230}
              className="w-10 h-10 flex-shrink-0 rounded-full object-cover"
              priority
            />
            <span className="font-display font-medium text-[17px] tracking-wide">Shin&apos;s Karaoke</span>
          </Link>
          <Link
            href="/"
            className="font-sans text-[14px] text-ink-2 hover:text-ink transition-colors"
          >
            ← Back to Home
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-6 lg:px-12 xl:px-16 py-8 lg:py-10">
        {/* Page Title */}
        <div className="flex flex-col items-center text-center mb-10 lg:mb-14 py-4 lg:py-6">
          <div className="font-sans text-[10px] text-red tracking-[0.3em] uppercase mb-3">Reservations</div>
          <h1 className="font-display font-medium text-[32px] lg:text-[48px] mb-4">
            Make a <em className="font-normal">Reservation</em>
          </h1>
          <p className="font-sans text-[14px] lg:text-[15px] text-ink-2 leading-[1.6] text-center max-w-[720px] mx-auto">
            Book your karaoke room for the perfect night out.
            <br />
            All reservations require approval and will be confirmed via email.
          </p>
        </div>

        {/* Loading State */}
        {isSubmitting && (
          <div className="text-center mb-8">
            <div className="inline-flex items-center bg-paper border border-line px-6 py-3">
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-ink" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span className="font-sans text-[14px] text-ink">Processing...</span>
            </div>
          </div>
        )}

        {/* Reservation Form */}
        <ReservationForm onSubmit={handleSubmit} isSubmitting={isSubmitting} />
      </main>

      {/* Footer */}
      <footer className="border-t border-line px-6 lg:px-12 xl:px-16 py-6 text-center">
        <p className="font-sans text-[14px] text-ink-2">
          Questions? Call us at <span className="font-display text-ink">(612) 331-1260</span>
        </p>
      </footer>
    </div>
  );
}
