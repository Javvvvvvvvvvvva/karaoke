'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { format, addDays, addMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, isBefore, parseISO, isAfter, isEqual } from 'date-fns';

const reservationSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().min(10, 'Please enter a valid phone number'),
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  date: z.string().min(1, 'Please select a date'),
  startTime: z.string().min(1, 'Please select a start time'),
  endTime: z.string().min(1, 'End time is required'), // 자동 계산되지만 검증용으로 유지
  duration: z.string().min(1, 'Please select a duration'),
  guests: z.number().min(1, 'At least 1 guest required').max(15, 'Maximum 15 guests'),
  dob: z.string().min(1, 'Date of birth is required'),
  notes: z.string().optional(),
  termsAgreed: z.boolean().refine(val => val === true, 'You must agree to the terms'),
  selectedRoom: z.enum(['small','large']),
});

export type ReservationForm = z.infer<typeof reservationSchema>;

interface ReservationFormProps {
  onSubmit: (data: ReservationForm) => void;
  isSubmitting?: boolean;
}

export default function ReservationForm({ onSubmit, isSubmitting = false }: ReservationFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedRoom, setSelectedRoom] = useState<'small' | 'large' | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [busyTimes, setBusyTimes] = useState<Array<{ startTime: string; endTime: string }>>([]);
  const [roomAvailability, setRoomAvailability] = useState<Record<string, Array<{ startTime: string; endTime: string }>> | null>(null);
  const [loadingBusyTimes, setLoadingBusyTimes] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
    trigger,
  } = useForm<ReservationForm>({
    resolver: zodResolver(reservationSchema),
    defaultValues: {
      duration: '',
      // selectedRoom은 사용자가 선택하면 setValue로 주입
    },
  });

  const watchedDate = watch('date');
  const watchedGuests = watch('guests');

  // Generate calendar dates (based on Chicago time)
  const getChicagoToday = () => {
    const now = new Date();
    const chicagoTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
    // 시간을 자정(00:00)으로 설정하여 날짜만 비교
    chicagoTime.setHours(0, 0, 0, 0);
    return chicagoTime;
  };
  
  const today = getChicagoToday();
  const minDate = today; // Same-day booking allowed (Chicago time)
  
  const generateCalendarDates = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);
    
    return eachDayOfInterval({
      start: calendarStart,
      end: calendarEnd
    });
  };

  const isDateAvailable = (date: Date) => {
    return !isBefore(date, minDate);
  };

  const handleDateSelect = (date: Date) => {
    if (isDateAvailable(date)) {
      const dateString = format(date, 'yyyy-MM-dd');
      setSelectedDate(dateString);
      setValue('date', dateString);
      trigger('date');
      
      // Reset time selections when date changes
      setValue('startTime', '');
      setValue('endTime', '');
    }
  };

  const goToPreviousMonth = () => {
    setCurrentMonth(addMonths(currentMonth, -1));
  };

  const goToNextMonth = () => {
    setCurrentMonth(addMonths(currentMonth, 1));
  };

  // 구글 캘린더에서 예약된 시간 조회 (방 타입별)
  useEffect(() => {
    const fetchBusyTimes = async () => {
      if (!selectedDate || !selectedRoom) {
        setBusyTimes([]);
        return;
      }

      setLoadingBusyTimes(true);
      console.log(`🔍 Fetching busy times for date: ${selectedDate}, roomType: ${selectedRoom}`);
      try {
        const response = await fetch(`/api/calendar/available-times?date=${selectedDate}&roomType=${selectedRoom}`);
        console.log(`📡 API Response status: ${response.status}`);
        
        if (!response.ok) {
          const errorData = await response.json();
          console.error('❌ API Error:', errorData);
          setBusyTimes([]);
          return;
        }
        
        const data = await response.json();
        console.log('📦 API Response data:', data);
        console.log('📦 Full API response:', JSON.stringify(data, null, 2));
        console.log('📦 API debug info:', data.debug);
        console.log(`📦 RoomType received by API: "${data.roomType || 'NULL/MISSING!'}"`);
        console.log(`📦 Selected room type (client): "${selectedRoom}"`);
        console.log('📦 busySlots details:', JSON.stringify(data.busySlots, null, 2));
        
        if (data.busySlots && Array.isArray(data.busySlots) && data.busySlots.length > 0) {
          console.log(`📅 Received ${data.busySlots.length} busy slots:`, data.busySlots);
          console.log(`⚠️ WARNING: busySlots should be empty if only 1-2 small room reservation(s) exist (3 max)`);
          data.busySlots.forEach((slot: { startTime: string; endTime: string }, idx: number) => {
            console.log(`  Busy slot ${idx + 1}: ${slot.startTime} - ${slot.endTime}`);
          });
          setBusyTimes(data.busySlots);
        } else {
          console.log('📅 No busy slots found (empty array or no data) ✅');
          setBusyTimes([]);
        }
        
        // 각 방의 개별 사용 가능 시간 저장 (small 방인 경우만)
        if (data.roomAvailability) {
          console.log('📦 Room availability:', data.roomAvailability);
          setRoomAvailability(data.roomAvailability);
        } else {
          setRoomAvailability(null);
        }
      } catch (error) {
        console.error('❌ Error fetching busy times:', error);
        setBusyTimes([]);
      } finally {
        setLoadingBusyTimes(false);
      }
    };

    fetchBusyTimes();
  }, [selectedDate, selectedRoom]);

  // 특정 시간이 예약되어 있는지 확인 (최소 1시간 예약 가능한지 체크)
  const isTimeSlotBusy = (time: string) => {
    if (busyTimes.length === 0) return false;
    
    const [hour, minute] = time.split(':').map(Number);
    const startTimeMinutes = hour * 60 + minute;
    // 최소 예약 시간: 1시간 (60분)
    const minDurationMinutes = 60;
    const endTimeMinutes = startTimeMinutes + minDurationMinutes;

    // 시작 시간부터 최소 1시간 동안 busy 구간이 있는지 체크
    const isBusy = busyTimes.some((busy) => {
      const [busyStartHour, busyStartMinute] = busy.startTime.split(':').map(Number);
      const [busyEndHour, busyEndMinute] = busy.endTime.split(':').map(Number);
      const busyStartMinutes = busyStartHour * 60 + busyStartMinute;
      const busyEndMinutes = busyEndHour * 60 + busyEndMinute;

      // 예약 시간(시작~시작+1시간)과 busy 구간이 겹치는지 확인
      const overlaps = startTimeMinutes < busyEndMinutes && endTimeMinutes > busyStartMinutes;
      
      if (overlaps) {
        console.log(`⏰ Time ${time} is busy (needs 1hr minimum, conflicts with ${busy.startTime} - ${busy.endTime})`);
      }
      
      return overlaps;
    });
    
    return isBusy;
  };

  // Generate time slots based on day of week
  const generateTimeSlots = (date: string) => {
    if (!date) return [];
    
    const selectedDate = parseISO(date);
    const dayOfWeek = selectedDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
    
    const slots = [];
    
    // Monday-Wednesday: 11am-8pm
    if ([1, 2, 3].includes(dayOfWeek)) {
      for (let hour = 11; hour < 20; hour++) {
        slots.push(`${hour.toString().padStart(2, '0')}:00`);
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    // Thursday: 11am-11pm
    else if (dayOfWeek === 4) {
      for (let hour = 11; hour < 23; hour++) {
        slots.push(`${hour.toString().padStart(2, '0')}:00`);
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    // Friday & Saturday: 11am-1am (until 23:30, no midnight slots)
    else if ([5, 6].includes(dayOfWeek)) {
      for (let hour = 11; hour < 24; hour++) {
        slots.push(`${hour.toString().padStart(2, '0')}:00`);
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    // Sunday: 5pm-11pm
    else if (dayOfWeek === 0) {
      for (let hour = 17; hour < 23; hour++) {
        slots.push(`${hour.toString().padStart(2, '0')}:00`);
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    
    return slots;
  };


  // 시작 시간과 duration으로 종료 시간 계산
  const calculateEndTime = (startTime: string, duration: string): string => {
    if (!startTime || !duration) return '';
    
    const [hours, minutes] = startTime.split(':').map(Number);
    const durationMinutes = parseFloat(duration) * 60;
    
    // 시작 시간을 분 단위로 변환
    const startTotalMinutes = hours * 60 + minutes;
    const endTotalMinutes = startTotalMinutes + durationMinutes;
    
    // 24시간(1440분)을 넘어가면 다음날로 처리
    const endMinutes = endTotalMinutes % (24 * 60);
    const endHours = Math.floor(endMinutes / 60);
    const endMins = endMinutes % 60;
    
    return `${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`;
  };

  // 선택한 시작 시간으로부터 예약 가능한 최대 duration 계산
  const calculateMaxDuration = (startTime: string): number => {
    if (!startTime) return 0;
    
    const [hour, minute] = startTime.split(':').map(Number);
    const startMinutes = hour * 60 + minute;
    
    // 요일별 마감 시간 설정
    const dayOfWeek = selectedDate ? parseISO(selectedDate).getDay() : 0;
    let closingHour = 23; // 기본값
    let closingMinute = 0;
    
    if ([1, 2, 3].includes(dayOfWeek)) {
      // 월~수: 8시까지 (20:00)
      closingHour = 20;
      closingMinute = 0;
    } else if (dayOfWeek === 4) {
      // 목요일: 11시까지 (23:00)
      closingHour = 23;
      closingMinute = 0;
    } else if ([5, 6].includes(dayOfWeek)) {
      // 금/토: 1시까지 (다음날 01:00) - 2시간 제한 적용
      closingHour = 1;
      closingMinute = 0;
    } else if (dayOfWeek === 0) {
      // 일요일: 11시까지 (23:00)
      closingHour = 23;
      closingMinute = 0;
    }
    
    // 마감 시간까지의 시간 계산
    let closingMinutes = closingHour * 60 + closingMinute;
    
    // 금/토의 경우 자정을 넘어가므로 처리
    if ([5, 6].includes(dayOfWeek) && closingHour < 12) {
      // 시작 시간이 자정 이전이면 마감 시간을 다음날로 계산
      if (startMinutes >= 11 * 60) { // 11:00 이후 시작 (같은 날)
        closingMinutes += 24 * 60; // 다음날 01:00
      }
      // 자정 이후 시작하는 경우는 generateTimeSlots에서 23:30까지만 제공하므로 고려하지 않음
    }
    
    // 시작 시간부터 마감 시간까지의 시간 계산
    let maxAvailableMinutes = closingMinutes - startMinutes;
    
    // 음수가 나오면 0으로 설정 (이미 마감 시간이 지난 경우)
    // 단, 금/토의 경우 자정을 넘어가므로 음수 체크 제외
    if (!([5, 6].includes(dayOfWeek) && closingHour < 12 && startMinutes >= 11 * 60)) {
      if (maxAvailableMinutes < 0) {
        maxAvailableMinutes = 0;
      }
    }
    
    // Small 방인 경우: 각 방의 개별 사용 가능 시간을 확인
    if (selectedRoom === 'small' && roomAvailability) {
      let maxRoomDuration = 0;
      
      // 각 방(small 1, 2, 3)의 사용 가능 시간 확인
      ['small1', 'small2', 'small3'].forEach((roomId) => {
        const availableSlots = roomAvailability[roomId] || [];
        
        // 시작 시간이 포함된 사용 가능 구간 찾기
        availableSlots.forEach((slot) => {
          const [slotStartHour, slotStartMinute] = slot.startTime.split(':').map(Number);
          const [slotEndHour, slotEndMinute] = slot.endTime.split(':').map(Number);
          let slotStartMinutes = slotStartHour * 60 + slotStartMinute;
          let slotEndMinutes = slotEndHour * 60 + slotEndMinute;
          
          // 자정을 넘어가는 경우 처리
          if (slotEndMinutes < slotStartMinutes) {
            slotEndMinutes += 24 * 60;
          }
          // 시작 시간도 자정 넘어가는 경우 처리
          if (slotStartHour < 6 && startMinutes >= 11 * 60) {
            slotStartMinutes += 24 * 60;
          }
          if (slotEndHour < 6 && startMinutes >= 11 * 60) {
            slotEndMinutes += 24 * 60;
          }
          
          // 시작 시간이 이 구간 안에 있는지 확인
          if (startMinutes >= slotStartMinutes && startMinutes < slotEndMinutes) {
            // 이 방에서 사용 가능한 시간 계산
            const availableMinutes = slotEndMinutes - startMinutes;
            const availableHours = availableMinutes / 60;
            maxRoomDuration = Math.max(maxRoomDuration, availableHours);
          }
        });
      });
      
      // 각 방의 최대 사용 가능 시간과 마감 시간 중 작은 값 사용
      if (maxRoomDuration > 0) {
        maxAvailableMinutes = Math.min(maxAvailableMinutes, maxRoomDuration * 60);
      } else {
        // 모든 방이 사용 중이면 0
        maxAvailableMinutes = 0;
      }
    } else {
      // Large 방이거나 roomAvailability가 없는 경우: 기존 로직 사용
      // busy 시간 고려 (구글 캘린더/DB 기준으로 방 타입이 꽉 찬 구간까지의 남은 시간만 허용)
      if (busyTimes.length > 0) {
        busyTimes.forEach((busy) => {
          const [busyStartHour, busyStartMinute] = busy.startTime.split(':').map(Number);
          const [busyEndHour, busyEndMinute] = busy.endTime.split(':').map(Number);
          const busyStartMinutes = busyStartHour * 60 + busyStartMinute;
          const busyEndMinutes = busyEndHour * 60 + busyEndMinute;
          
          // 시작 시간 이후에 처음 만나는 "꽉 찬" 구간의 시작 시각까지만 사용
          if (busyStartMinutes > startMinutes) {
            const availableMinutes = busyStartMinutes - startMinutes;
            maxAvailableMinutes = Math.min(maxAvailableMinutes, availableMinutes);
          }
        });
      }
    }
    
    // 시간으로 변환
    const maxHours = maxAvailableMinutes / 60;
    
    // 금/토는 2시간 제한
    if ([5, 6].includes(dayOfWeek)) {
      return Math.min(maxHours, 2);
    }
    
    // 최대 5시간 제한 (다른 요일)
    return Math.min(maxHours, 5);
  };

  // 가능한 duration 옵션 생성
  const getAvailableDurations = (): number[] => {
    const startTime = watch('startTime');
    if (!startTime) return [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
    
    const maxDuration = calculateMaxDuration(startTime);
    const durations: number[] = [];
    
    // 0.5시간(30분)부터 최대 duration까지 생성
    for (let i = 0.5; i <= maxDuration; i += 0.5) {
      durations.push(i);
    }
    
    return durations.length > 0 ? durations : [0.5, 1]; // 최소 1개는 있어야 함
  };

  // Duration 변경 핸들러
  const handleDurationChange = (duration: string) => {
    setValue('duration', duration);
    
    const startTime = watch('startTime');
    if (startTime) {
      const endTime = calculateEndTime(startTime, duration);
      setValue('endTime', endTime);
      
      // 금요일/토요일 2시간 제한 확인
      if (selectedDate) {
        const selectedDateObj = parseISO(selectedDate);
        const dayOfWeek = selectedDateObj.getDay();
        
        if ([5, 6].includes(dayOfWeek) && parseFloat(duration) > 2) {
          toast.error('Friday and Saturday reservations are limited to a maximum of 2 hours.', {
            duration: 4000,
          });
          setValue('duration', '');
          setValue('endTime', '');
          return;
        }
      }
    }
    trigger('duration');
    trigger('endTime');
  };

  // Start Time 변경 핸들러
  const handleStartTimeChange = (startTime: string) => {
    setValue('startTime', startTime);
    
    // 기존 duration이 새로운 최대값을 초과하면 초기화
    const duration = watch('duration');
    if (duration) {
      const maxDuration = calculateMaxDuration(startTime);
      const currentDuration = parseFloat(duration);
      
      if (currentDuration > maxDuration) {
        // 최대값 초과하면 duration 초기화
        setValue('duration', '');
        setValue('endTime', '');
        console.log(`⚠️ Duration reset: ${currentDuration}h exceeds max ${maxDuration}h for ${startTime}`);
      } else {
        // 유효하면 endTime 재계산
        const endTime = calculateEndTime(startTime, duration);
        setValue('endTime', endTime);
        trigger('endTime');
      }
    }
    trigger('startTime');
  };

  // 호환성을 위한 함수 (endTime 직접 선택은 더 이상 사용하지 않음)
  const handleTimeChange = (field: 'startTime' | 'endTime', value: string) => {
    if (field === 'startTime') {
      handleStartTimeChange(value);
    } else {
      setValue(field, value);
      trigger(field);
    }
  };

  const handleRoomSelection = (roomType: 'small' | 'large') => {
    setSelectedRoom(roomType);
    setValue('selectedRoom', roomType as any);
    // 방 타입 변경 시 busyTimes 초기화 (useEffect에서 자동으로 다시 가져옴)
    setBusyTimes([]);
    // 시간 선택도 초기화
    setValue('startTime', '');
    setValue('endTime', '');
    // Auto-set guests based on room capacity
    if (roomType === 'small') {
      setValue('guests', Math.min(watchedGuests || 4, 4));
    } else {
      setValue('guests', Math.max(watchedGuests || 1, 1));
    }
  };

  const nextStep = async () => {
    let isValid = false;
    
    if (currentStep === 1) {
      // For step 1, only validate date
      isValid = selectedDate !== '';
    } else if (currentStep === 2) {
      // For step 2, validate room, start time and duration
      const startTime = watch('startTime');
      const duration = watch('duration');
      isValid = selectedRoom !== null && startTime !== '' && duration !== '';
    } else if (currentStep === 3) {
      // For step 3, validate required fields
      const name = watch('name') || '';
      const phone = watch('phone') || '';
      const email = watch('email') || '';
      const guests = watch('guests') ?? 0;
      const dob = watch('dob') || '';
      isValid = name !== '' && phone !== '' && email !== '' && guests > 0 && dob !== '';
    } else if (currentStep === 4) {
      // For step 4, validate checkboxes
      const termsAgreed = watch('termsAgreed');
      isValid = termsAgreed;
    } else {
      // For other steps, validate the form
      isValid = await trigger();
    }
    
    if (isValid && currentStep < 4) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const onFormSubmit = async (data: ReservationForm) => {
    onSubmit(data);
  };

  return (
    <div className="w-full px-0">
      {/* Progress Steps */}
      <div className="flex justify-center mb-8 lg:mb-12 xl:mb-16">
        {[1, 2, 3, 4].map((step) => (
          <div key={step} className="flex items-center">
            <div
              className={`w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 xl:w-16 xl:h-16 rounded-full border-2 flex items-center justify-center text-base sm:text-lg lg:text-xl xl:text-2xl font-semibold ${
                step <= currentStep
                  ? 'border-white bg-white text-black shadow-lg'
                  : 'border-white/30 text-white/50'
              }`}
            >
              {step}
            </div>
            {step < 4 && (
              <div
                className={`w-16 sm:w-20 lg:w-24 xl:w-32 h-0.5 mx-2 sm:mx-3 lg:mx-4 xl:mx-6 rounded-full ${
                  step < currentStep ? 'bg-white' : 'bg-white/30'
                }`}
              />
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-6 lg:space-y-10">
        {/* Step 1: Date Selection */}
        {currentStep === 1 && (
          <div className="card">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-serif mb-4 sm:mb-6 lg:mb-8 text-center">Select Date</h2>
            
            {/* Calendar Header */}
            <div className="flex justify-between items-center mb-4 sm:mb-6 lg:mb-8">
              <button
                type="button"
                onClick={goToPreviousMonth}
                className="p-2 sm:p-3 lg:p-4 rounded-lg bg-gray-700 text-white hover:bg-gray-600 transition-colors"
              >
                <svg className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              
              <h3 className="text-xl sm:text-2xl lg:text-3xl xl:text-4xl font-serif text-white">
                {format(currentMonth, 'MMMM yyyy')}
              </h3>
              
              <button
                type="button"
                onClick={goToNextMonth}
                className="p-2 sm:p-3 lg:p-4 rounded-lg bg-gray-700 text-white hover:bg-gray-600 transition-colors"
              >
                <svg className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
            
            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-2 sm:gap-3 lg:gap-4 xl:gap-5">
              {/* Day Headers */}
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day} className="text-center text-sm sm:text-base lg:text-lg xl:text-xl font-medium text-gray-400 py-2 sm:py-3 lg:py-4">
                  {day}
                </div>
              ))}
              
              {/* Calendar Days */}
              {generateCalendarDates().map((date) => {
                const dateString = format(date, 'yyyy-MM-dd');
                const isAvailable = isDateAvailable(date);
                const isSelected = selectedDate === dateString;
                const isCurrentMonth = isSameMonth(date, currentMonth);
                
                return (
                  <button
                    key={dateString}
                    type="button"
                    onClick={() => handleDateSelect(date)}
                    disabled={!isAvailable}
                    className={`p-3 sm:p-4 lg:p-5 xl:p-6 rounded-lg text-center transition-all duration-200 min-h-[50px] sm:min-h-[60px] lg:min-h-[70px] xl:min-h-[80px] flex items-center justify-center ${
                      isSelected
                        ? 'bg-gradient-to-r from-yellow-500 to-yellow-600 text-black shadow-xl scale-105'
                        : isAvailable && isCurrentMonth
                        ? 'bg-gray-800 text-white hover:bg-gray-700 hover:scale-105 hover:shadow-lg'
                        : isCurrentMonth
                        ? 'bg-gray-900 text-gray-500 cursor-not-allowed'
                        : 'bg-transparent text-gray-600'
                    }`}
                  >
                    <div className="text-sm sm:text-base lg:text-lg xl:text-xl font-medium">
                      {format(date, 'd')}
                    </div>
                  </button>
                );
              })}
            </div>
            
            {/* Available Dates Notice */}
            <div className="mt-4 sm:mt-6 lg:mt-8 text-center">
              <p className="text-sm sm:text-base lg:text-lg xl:text-xl text-gray-400">
                Available dates are highlighted. Same-day reservations are welcome!
              </p>
            </div>
            {errors.date && (
              <p className="text-red-400 text-sm sm:text-base mt-2 text-center">{errors.date.message}</p>
            )}
            <div className="flex justify-center mt-5 sm:mt-6 lg:mt-8">
              <button
                type="button"
                onClick={nextStep}
                disabled={!selectedDate || isSubmitting}
                className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-8 sm:px-10 lg:px-14 xl:px-16 py-3 sm:py-3.5 lg:py-4 xl:py-5 rounded-xl hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-base sm:text-lg lg:text-xl xl:text-2xl disabled:opacity-50 disabled:cursor-not-allowed shadow-2xl hover:shadow-yellow-500/20 transform hover:scale-105"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Room & Time Selection */}
        {currentStep === 2 && (
          <div className="card">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif mb-6 sm:mb-8 lg:mb-10">Select Room & Time</h2>
            
            {/* Room Selection */}
            <div className="mb-6 sm:mb-8 lg:mb-10">
              <h3 className="text-lg sm:text-xl lg:text-2xl font-serif mb-4 sm:mb-6 lg:mb-8">Room Type</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
                <button
                  type="button"
                  onClick={() => handleRoomSelection('small')}
                  className={`p-6 sm:p-8 lg:p-10 rounded-lg border text-left transition-all duration-200 hover:scale-105 ${
                    selectedRoom === 'small'
                      ? 'border-yellow-500 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black shadow-lg'
                      : 'border-gray-600 hover:border-gray-500 bg-gray-800 hover:bg-gray-700'
                  }`}
                >
                  <div className="font-medium text-lg sm:text-xl lg:text-2xl">Small Room</div>
                  <div className="text-sm sm:text-base lg:text-lg opacity-70">1-8 people</div>
                  <div className="text-xl sm:text-2xl lg:text-3xl font-light mt-3 sm:mt-4">$37/hour</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoomSelection('large')}
                  className={`p-6 sm:p-8 lg:p-10 rounded-lg border text-left transition-all duration-200 hover:scale-105 ${
                    selectedRoom === 'large'
                      ? 'border-yellow-500 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black shadow-lg'
                      : 'border-gray-600 hover:border-gray-500 bg-gray-800 hover:bg-gray-700'
                  }`}
                >
                  <div className="font-medium text-lg sm:text-xl lg:text-2xl">Large Room</div>
                  <div className="text-sm sm:text-base lg:text-lg opacity-70">9-15 people</div>
                  <div className="text-xl sm:text-2xl lg:text-3xl font-light mt-3 sm:mt-4">$47/hour</div>
                </button>
              </div>
            </div>

            {/* Time Selection */}
            <div className="mb-6 sm:mb-8 lg:mb-10">
              <h3 className="text-lg sm:text-xl lg:text-2xl font-serif mb-4 sm:mb-6 lg:mb-8">Time</h3>
              {selectedDate && (() => {
                const selectedDateObj = parseISO(selectedDate);
                const dayOfWeek = selectedDateObj.getDay();
                if ([5, 6].includes(dayOfWeek)) {
                  return (
                    <div className="mb-4 sm:mb-6 lg:mb-8 space-y-2">
                      <div className="p-3 sm:p-4 lg:p-5 bg-yellow-900/20 border border-yellow-500/30 rounded">
                        <p className="text-yellow-300 text-sm sm:text-base lg:text-lg">
                          ⚠️ Friday and Saturday reservations are limited to maximum 2 hours.
                        </p>
                      </div>
                      <div className="p-3 sm:p-4 lg:p-5 bg-blue-900/20 border border-blue-500/30 rounded">
                        <p className="text-blue-300 text-sm sm:text-base lg:text-lg">
                          ℹ️ Friday & Saturday hours: 11:00 AM - 1:00 AM (next day). Time slots start from 11:00 AM.
                        </p>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
                <div>
                  <label className="block text-sm sm:text-base lg:text-lg mb-2 sm:mb-3">
                    Start Time
                    {loadingBusyTimes && (
                      <span className="ml-2 text-xs text-gray-400">(Checking availability...)</span>
                    )}
                  </label>
                  <select
                    {...register('startTime')}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    className="form-input w-full text-sm sm:text-base lg:text-lg"
                    disabled={loadingBusyTimes}
                  >
                    <option value="">Select start time</option>
                    {generateTimeSlots(selectedDate).map((time) => {
                      const isBusy = isTimeSlotBusy(time);
                      return (
                        <option 
                          key={time} 
                          value={time}
                          disabled={isBusy}
                          className={isBusy ? 'text-gray-400' : ''}
                        >
                          {time} {isBusy ? '(Unavailable)' : ''}
                        </option>
                      );
                    })}
                  </select>
                  {errors.startTime && (
                    <p className="text-red-400 text-sm mt-1">{errors.startTime.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm sm:text-base lg:text-lg mb-2 sm:mb-3">
                    Duration
                    {selectedDate && (() => {
                      const selectedDateObj = parseISO(selectedDate);
                      const dayOfWeek = selectedDateObj.getDay();
                      if ([5, 6].includes(dayOfWeek)) {
                        return <span className="ml-2 text-xs text-yellow-400">(Max 2 hours for Fri/Sat)</span>;
                      }
                      return null;
                    })()}
                  </label>
                  <select
                    {...register('duration')}
                    onChange={(e) => handleDurationChange(e.target.value)}
                    className="form-input w-full text-sm sm:text-base lg:text-lg"
                    disabled={!watch('startTime')}
                  >
                    <option value="">Select duration</option>
                    {getAvailableDurations().map((duration) => (
                      <option key={duration} value={duration}>
                        {duration} {duration === 1 ? 'hour' : 'hours'}
                      </option>
                    ))}
                  </select>
                  {watch('startTime') && (
                    <p className="text-xs sm:text-sm text-white/50 mt-2">
                      Maximum available: {calculateMaxDuration(watch('startTime'))} hours
                    </p>
                  )}
                  {errors.duration && (
                    <p className="text-red-400 text-sm mt-1">{errors.duration.message}</p>
                  )}
                  {watch('startTime') && watch('duration') && (
                    <p className="text-sm text-gray-400 mt-2">
                      End time: <span className="text-white font-medium">{calculateEndTime(watch('startTime'), watch('duration'))}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-between mt-8 sm:mt-10 lg:mt-12">
              <button
                type="button"
                onClick={prevStep}
                className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5 rounded-lg hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-base sm:text-lg lg:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Back
              </button>
              <button
                type="button"
                onClick={nextStep}
                disabled={!selectedRoom || isSubmitting}
                className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5 rounded-lg hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-base sm:text-lg lg:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Guest Information */}
        {currentStep === 3 && (
          <div className="card">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif mb-6 sm:mb-8 lg:mb-10">Guest Information</h2>
            
            <div className="space-y-4 sm:space-y-6 lg:space-y-8">
              <div>
                <label className="block text-sm sm:text-base lg:text-lg mb-2 sm:mb-3">Full Name *</label>
                <input
                  {...register('name')}
                  className="form-input w-full text-sm sm:text-base lg:text-lg"
                  placeholder="Enter your full name"
                />
                {errors.name && (
                  <p className="text-red-400 text-sm mt-1">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm sm:text-base lg:text-lg mb-2 sm:mb-3">Phone Number *</label>
                <input
                  {...register('phone')}
                  className="form-input w-full text-sm sm:text-base lg:text-lg"
                  placeholder="(612) 331-1260"
                />
                {errors.phone && (
                  <p className="text-red-400 text-sm mt-1">{errors.phone.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm sm:text-base lg:text-lg mb-2 sm:mb-3">Email *</label>
                <input
                  {...register('email')}
                  type="email"
                  className="form-input w-full text-sm sm:text-base lg:text-lg"
                  placeholder="your@email.com"
                />
                {errors.email && (
                  <p className="text-red-400 text-sm mt-1">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm sm:text-base lg:text-lg mb-2 sm:mb-3">Number of Guests *</label>
                <select
                  {...register('guests', { valueAsNumber: true })}
                  className="form-input w-full text-sm sm:text-base lg:text-lg"
                >
                  {Array.from({ length: selectedRoom === 'small' ? 8 : 15 }, (_, i) => i + 1).map((num) => (
                    <option key={num} value={num}>
                      {num} {num === 1 ? 'guest' : 'guests'}
                    </option>
                  ))}
                </select>
                {errors.guests && (
                  <p className="text-red-400 text-sm mt-1">{errors.guests.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm sm:text-base lg:text-lg mb-2 sm:mb-3">Date of Birth *</label>
                <input
                  {...register('dob')}
                  type="date"
                  className="form-input w-full text-sm sm:text-base lg:text-lg"
                />
                {errors.dob && (
                  <p className="text-red-400 text-sm mt-1">{errors.dob.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm sm:text-base lg:text-lg mb-2 sm:mb-3">Special Requests</label>
                <textarea
                  {...register('notes')}
                  className="form-input w-full h-32 sm:h-36 lg:h-40 resize-none text-sm sm:text-base lg:text-lg"
                  placeholder="Any special requests or notes..."
                />
              </div>
            </div>

            <div className="flex justify-between mt-8 sm:mt-10 lg:mt-12">
              <button
                type="button"
                onClick={prevStep}
                className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5 rounded-lg hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-base sm:text-lg lg:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Back
              </button>
              <button
                type="button"
                onClick={nextStep}
                disabled={isSubmitting}
                className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5 rounded-lg hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-base sm:text-lg lg:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Confirmation & Terms */}
        {currentStep === 4 && (
          <div className="card">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif mb-6 sm:mb-8 lg:mb-10">Confirm & Terms</h2>
            
            {/* Reservation Summary */}
            <div className="bg-black/30 border border-white/20 rounded-lg p-4 sm:p-6 lg:p-8 mb-6 sm:mb-8 lg:mb-10">
              <h3 className="font-medium text-lg sm:text-xl lg:text-2xl mb-4 sm:mb-6">Reservation Summary</h3>
              
              {/* 예약 정보 */}
              <div className="space-y-3 sm:space-y-4 text-sm sm:text-base lg:text-lg mb-6 sm:mb-8">
                <div className="flex justify-between items-center pb-3 border-b border-white/10">
                  <span className="text-white/70">Date:</span>
                  <span className="font-medium">{selectedDate && format(parseISO(selectedDate), 'EEEE, MMMM dd, yyyy')}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/10">
                  <span className="text-white/70">Time:</span>
                  <span className="font-medium">{watch('startTime')} - {watch('endTime')}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/10">
                  <span className="text-white/70">Duration:</span>
                  <span className="font-medium">{watch('duration')} {watch('duration') === '1' ? 'hour' : 'hours'}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/10">
                  <span className="text-white/70">Room:</span>
                  <span className="font-medium">{selectedRoom === 'small' ? 'Small Room' : 'Large Room'}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/10">
                  <span className="text-white/70">Guests:</span>
                  <span className="font-medium">{watch('guests')} {watch('guests') === 1 ? 'guest' : 'guests'}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/10">
                  <span className="text-white/70">Name:</span>
                  <span className="font-medium">{watch('name')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-white/70">Phone:</span>
                  <span className="font-medium">{watch('phone')}</span>
                </div>
              </div>

              {/* 총 금액 계산 및 표시 */}
              {watch('duration') && selectedRoom && (() => {
                const duration = parseFloat(watch('duration') || '0');
                const pricePerHour = selectedRoom === 'small' ? 37 : 47;
                const totalPrice = duration * pricePerHour;
                
                return (
                  <div className="bg-gradient-to-r from-yellow-500/20 to-yellow-600/20 border border-yellow-500/30 rounded-lg p-4 sm:p-5 lg:p-6">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm sm:text-base lg:text-lg text-white/80">Price per hour:</span>
                      <span className="text-sm sm:text-base lg:text-lg font-medium">${pricePerHour}/hour</span>
                    </div>
                    <div className="flex justify-between items-center mb-3 pb-3 border-b border-yellow-500/20">
                      <span className="text-sm sm:text-base lg:text-lg text-white/80">Duration:</span>
                      <span className="text-sm sm:text-base lg:text-lg font-medium">{duration} {duration === 1 ? 'hour' : 'hours'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-base sm:text-lg lg:text-xl font-semibold">Total Amount:</span>
                      <span className="text-2xl sm:text-3xl lg:text-4xl font-bold text-yellow-500">
                        ${totalPrice.toFixed(2)} +tax
                      </span>
                    </div>
                    <div className="mt-2 text-xs sm:text-sm text-white/60 text-right">
                      {duration} {duration === 1 ? 'hour' : 'hours'} × ${pricePerHour}/hour
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Terms and Conditions */}
            <div className="mb-6 sm:mb-8 lg:mb-10">
              <h3 className="font-medium mb-3 sm:mb-4 lg:mb-6 text-base sm:text-lg lg:text-xl">Terms & Conditions</h3>
              <div className="text-xs sm:text-sm lg:text-base text-white/70 space-y-2 sm:space-y-3 max-h-32 sm:max-h-40 lg:max-h-48 overflow-y-auto border border-white/20 rounded p-3 sm:p-4 lg:p-5">
                <p>• By making a reservation, you agree to our terms and conditions.</p>
                <p>• You are responsible for any damages or cleaning fees.</p>
                <p>• Cancellations must be made at least 12 hours in advance.</p>
                <p>• Same-day bookings are only accepted by phone.</p>
                <p>• All reservations require manual approval.</p>
                <p>• No outside food or drinks allowed.</p>
                <p>• Management reserves the right to refuse service.</p>
              </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-4 sm:space-y-6 lg:space-y-8 mb-6 sm:mb-8 lg:mb-10">
              <label className="flex items-start space-x-3 sm:space-x-4 lg:space-x-5">
                <input
                  {...register('termsAgreed')}
                  type="checkbox"
                  className="mt-1 w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7"
                />
                <span className="text-sm sm:text-base lg:text-lg">
                  I agree to the terms and conditions *
                </span>
              </label>
              {errors.termsAgreed && (
                <p className="text-red-400 text-xs sm:text-sm lg:text-base">{errors.termsAgreed.message}</p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row justify-between gap-4 sm:gap-6 lg:gap-8 mt-6 sm:mt-8 lg:mt-10">
              <button
                type="button"
                onClick={prevStep}
                className="bg-gradient-to-r from-gray-600 to-gray-700 text-white px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5 rounded-lg hover:from-gray-500 hover:to-gray-600 transition-all font-semibold text-base sm:text-lg lg:text-xl"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5 rounded-lg hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-base sm:text-lg lg:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Reservation'}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
