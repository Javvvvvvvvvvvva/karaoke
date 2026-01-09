'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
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

      // Helper: build America/Chicago offset string (-05:00/-06:00) for the given date and time
      // 정확한 방법: Intl API를 사용해서 특정 날짜/시간의 Chicago 오프셋 계산
      const getChicagoOffset = (yyyyMmDd: string, hhMm: string): string => {
        // Chicago 시간대로 해석한 날짜/시간 문자열 생성
        const chicagoTimeStr = `${yyyyMmDd}T${hhMm}:00`;
        
        // 이 시간을 UTC로 변환하기 위해 Date 객체 사용
        // 방법: 임의의 UTC 시간을 시도해서 Chicago 시간이 일치하는 것 찾기
        // 더 정확한 방법: Date 객체를 사용하되, timeZone 옵션 활용
        
        // 실제로는 더 간단한 방법: 특정 날짜/시간의 Chicago 오프셋을 직접 계산
        // 2026년 1월 2일 14:30은 CST (UTC-6)이어야 함
        // DST는 3월 둘째 주 일요일 2:00 AM부터 11월 첫째 주 일요일 2:00 AM까지 적용
        
        const [year, month, day] = yyyyMmDd.split('-').map(Number);
        const dateObj = new Date(year, month - 1, day);
        const monthNum = month; // 1-12
        const dayNum = day;
        const dayOfWeek = dateObj.getDay(); // 0=Sunday
        
        // DST 계산: 3월 둘째 주 일요일 2:00 AM ~ 11월 첫째 주 일요일 2:00 AM
        let isDST = false;
        if (monthNum > 3 && monthNum < 11) {
          // 4월~10월은 확실히 DST
          isDST = true;
        } else if (monthNum === 3) {
          // 3월: 둘째 주 일요일 2:00 AM 이후
          // 둘째 주 일요일 = 8일부터 14일 사이의 일요일
          const secondSunday = 8 + (7 - dayOfWeek) % 7;
          if (dayNum > secondSunday || (dayNum === secondSunday && parseInt(hhMm.split(':')[0]) >= 2)) {
            isDST = true;
          }
        } else if (monthNum === 11) {
          // 11월: 첫째 주 일요일 2:00 AM 이전
          // 첫째 주 일요일 = 1일부터 7일 사이의 일요일
          const firstSunday = 1 + (7 - dayOfWeek) % 7;
          if (dayNum < firstSunday || (dayNum === firstSunday && parseInt(hhMm.split(':')[0]) < 2)) {
            isDST = true;
          }
        }
        
        // CST = UTC-6, CDT = UTC-5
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
      
      // If end time is earlier than start time, it's the next day
      let endDate = data.date;
      if (endMinutes < startMinutes) {
        const dateObj = new Date(data.date);
        dateObj.setDate(dateObj.getDate() + 1);
        endDate = dateObj.toISOString().split('T')[0];
      }

      // 각 시간에 대해 정확한 오프셋 계산 (시작 시간과 종료 시간이 다른 날일 수 있음)
      const startOffset = getChicagoOffset(data.date, data.startTime);
      const endOffset = getChicagoOffset(endDate, data.endTime);

      // Create reservation via API (with validation)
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
      
      console.log('📅 Reservation time conversion:', {
        input_date: data.date,
        input_startTime: data.startTime,
        input_endTime: data.endTime,
        start_time: reservationData.start_time,
        end_time: reservationData.end_time,
        startOffset,
        endOffset,
      });

      let response: Response;
      let result: any;
      
      try {
        response = await fetch('/api/reservations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(reservationData),
        });
        
        result = await response.json();
      } catch (fetchError: any) {
        // 네트워크 에러 처리
        if (fetchError.name === 'TypeError' && fetchError.message.includes('fetch')) {
          throw new Error('Network error: Please check your internet connection and try again.');
        }
        throw fetchError;
      }

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create reservation');
      }

      setIsSuccess(true);
      toast.success('Reservation request submitted successfully! You will receive an email notification once approved.');
    } catch (error: any) {
      console.error('Error creating reservation:', error);
      
      // 에러 메시지를 더 친절하게 표시
      let errorMessage = 'An error occurred while creating your reservation.';
      if (error.message) {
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
            <p className="text-gray-600 mb-4">
              Thank you for your reservation request! We've received your booking and will review it shortly.
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <h3 className="font-semibold text-blue-900 mb-2">Deposit Required</h3>
              <p className="text-sm text-blue-800 mb-2">
                Please send your deposit via Venmo or Zelle to secure your reservation:
              </p>
              <div className="text-sm text-blue-700 space-y-3 mb-2">
                <div>
                  <p><strong>Venmo:</strong> <a href="https://account.venmo.com/u/koreamn" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 underline">@koreamn</a> or <a href="https://account.venmo.com/u/koreamn" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 underline">venmo.com/u/koreamn</a></p>
                </div>
                <div>
                  <p><strong>Zelle:</strong></p>
                  <div className="mt-3 flex justify-center">
                    <div className="bg-white p-3 rounded-lg shadow-md">
                      <img 
                        src="/zelle-qr.png?v=2" 
                        alt="Zelle QR Code" 
                        className="w-40 h-40"
                      />
                    </div>
                  </div>
                </div>
              </div>
              <p className="text-xs text-blue-600">
                Your reservation will be approved after we confirm your deposit payment.
              </p>
            </div>
            <p className="text-sm text-gray-600">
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
            <h3 className="text-lg sm:text-xl lg:text-2xl xl:text-3xl font-semibold text-white mb-2 lg:mb-3 text-center">Need Help?</h3>
            <p className="text-sm sm:text-base lg:text-lg xl:text-xl text-gray-200 leading-relaxed text-center mx-auto">
              Questions about your reservation? Call us at <span className="text-yellow-500 font-mono">(612) 331-1260</span> - we're here to help!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}