'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { format, addMonths, addDays, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isBefore, isAfter, parseISO } from 'date-fns';
import {
  MIN_ADVANCE_BOOKING_HOURS,
  getChicagoNow,
  isTimeSlotPast,
  isTimeSlotWithinAdvanceWindow,
} from '@/lib/reservationTiming';
import { isValidPhoneNumber, normalizePhoneDigits } from '@/lib/contactValidation';

const reservationSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .transform(normalizePhoneDigits)
    .refine(isValidPhoneNumber, 'Please enter a valid 10-digit phone number'),
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  date: z.string().min(1, 'Please select a date'),
  startTime: z.string().min(1, 'Please select a start time'),
  endTime: z.string().min(1, 'End time is required'),
  duration: z.string().min(1, 'Please select a duration'),
  guests: z.number().min(1, 'At least 1 guest required').max(15, 'Maximum 15 guests'),
  dob: z.string().min(1, 'Date of birth is required'),
  notes: z.string().optional(),
  termsAgreed: z.boolean().refine(val => val === true, 'You must agree to the terms'),
  selectedRoom: z.enum(['small','large']),
  depositNoticeAgreed: z.boolean().refine(val => val === true, 'You must acknowledge the deposit payment notice'),
});

export type ReservationForm = z.infer<typeof reservationSchema>;

interface ReservationFormProps {
  onSubmit: (data: ReservationForm) => void;
  isSubmitting?: boolean;
}

// Step titles configuration
const stepConfig = [
  { num: '01', kicker: 'STEP ONE · RESERVATION', title: 'Choose a', titleItalic: 'date' },
  { num: '02', kicker: 'STEP TWO · RESERVATION', title: 'Room &', titleItalic: 'time' },
  { num: '03', kicker: 'STEP THREE · RESERVATION', title: 'Guest', titleItalic: 'details' },
  { num: '04', kicker: 'STEP FOUR · RESERVATION', title: 'Review &', titleItalic: 'confirm' },
  { num: '05', kicker: 'STEP FIVE · RESERVATION', title: 'Read &', titleItalic: 'Agree' },
];

export function getPaymentBreakdown(duration: number, room: 'small' | 'large') {
  const pricePerHour = room === 'small' ? 37 : 47;
  const totalPrice = duration * pricePerHour;
  const depositPerHourWithTax = room === 'small' ? 10.90 : 21.81;
  const depositAmount = depositPerHourWithTax * duration;
  return {
    pricePerHour,
    totalPrice,
    depositAmount,
    dueAtVenue: totalPrice - depositAmount,
  };
}

// Convert a 2000–2099 year into its English-word form: 2026 → "two thousand twenty-six"
function yearToWords(year: number): string {
  if (year < 2000 || year > 2099) return String(year);
  const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const teens = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  const last2 = year % 100;
  if (last2 === 0) return 'two thousand';
  if (last2 < 10) return `two thousand ${ones[last2]}`;
  if (last2 < 20) return `two thousand ${teens[last2 - 10]}`;
  const tenDigit = Math.floor(last2 / 10);
  const oneDigit = last2 % 10;
  return oneDigit === 0
    ? `two thousand ${tens[tenDigit]}`
    : `two thousand ${tens[tenDigit]}-${ones[oneDigit]}`;
}

export default function ReservationForm({ onSubmit, isSubmitting = false }: ReservationFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedRoom, setSelectedRoom] = useState<'small' | 'large' | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [busyTimes, setBusyTimes] = useState<Array<{ startTime: string; endTime: string }>>([]);
  const [roomAvailability, setRoomAvailability] = useState<Record<string, Array<{ startTime: string; endTime: string }>> | null>(null);
  const [loadingBusyTimes, setLoadingBusyTimes] = useState(false);
  const [blockedDates, setBlockedDates] = useState<string[]>([]);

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
    },
  });

  const watchedGuests = watch('guests');
  const watchedDuration = watch('duration');
  const paymentBreakdown =
    selectedRoom && watchedDuration
      ? getPaymentBreakdown(parseFloat(watchedDuration), selectedRoom)
      : null;

  // Fetch blocked dates on component mount
  useEffect(() => {
    const fetchBlockedDates = async () => {
      try {
        const response = await fetch('/api/blocked-dates');
        const data = await response.json();
        if (data.blockedDates) {
          setBlockedDates(data.blockedDates.map((bd: { date: string }) => bd.date));
        }
      } catch (error) {
        console.error('Error fetching blocked dates:', error);
      }
    };
    fetchBlockedDates();
  }, []);

  // Generate calendar dates (based on Chicago / Minnesota time)
  const getChicagoToday = () => {
    const chicagoTime = getChicagoNow();
    chicagoTime.setHours(0, 0, 0, 0);
    return chicagoTime;
  };

  const today = getChicagoToday();
  const minDate = today;
  const maxDate = addDays(today, 60);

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
    if (isBefore(date, minDate) || isAfter(date, maxDate)) {
      return false;
    }

    const dateString = format(date, 'yyyy-MM-dd');
    if (blockedDates.includes(dateString)) {
      return false;
    }

    return true;
  };

  const handleDateSelect = (date: Date) => {
    if (isDateAvailable(date)) {
      const dateString = format(date, 'yyyy-MM-dd');
      setSelectedDate(dateString);
      setValue('date', dateString);
      trigger('date');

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

  // Fetch busy times from Google Calendar
  useEffect(() => {
    const fetchBusyTimes = async () => {
      if (!selectedDate || !selectedRoom) {
        setBusyTimes([]);
        return;
      }

      setLoadingBusyTimes(true);
      try {
        const response = await fetch(`/api/calendar/available-times?date=${selectedDate}&roomType=${selectedRoom}`);

        if (!response.ok) {
          setBusyTimes([]);
          return;
        }

        const data = await response.json();

        if (data.busySlots && Array.isArray(data.busySlots) && data.busySlots.length > 0) {
          setBusyTimes(data.busySlots);
        } else {
          setBusyTimes([]);
        }

        if (data.roomAvailability) {
          setRoomAvailability(data.roomAvailability);
        } else {
          setRoomAvailability(null);
        }
      } catch (error) {
        console.error('Error fetching busy times:', error);
        setBusyTimes([]);
      } finally {
        setLoadingBusyTimes(false);
      }
    };

    fetchBusyTimes();
  }, [selectedDate, selectedRoom]);

  const isTimeSlotBusy = (time: string) => {
    if (busyTimes.length === 0) return false;

    const [hour, minute] = time.split(':').map(Number);
    const startTimeMinutes = hour * 60 + minute;
    const minDurationMinutes = 60;
    const endTimeMinutes = startTimeMinutes + minDurationMinutes;

    const isBusy = busyTimes.some((busy) => {
      const [busyStartHour, busyStartMinute] = busy.startTime.split(':').map(Number);
      const [busyEndHour, busyEndMinute] = busy.endTime.split(':').map(Number);
      const busyStartMinutes = busyStartHour * 60 + busyStartMinute;
      const busyEndMinutes = busyEndHour * 60 + busyEndMinute;

      const overlaps = startTimeMinutes < busyEndMinutes && endTimeMinutes > busyStartMinutes;
      return overlaps;
    });

    return isBusy;
  };

  const getTimeSlotBlockReason = (time: string): 'busy' | 'past' | 'too_soon' | null => {
    if (isTimeSlotBusy(time)) return 'busy';
    if (!selectedDate) return null;
    if (isTimeSlotPast(selectedDate, time)) return 'past';
    if (isTimeSlotWithinAdvanceWindow(selectedDate, time)) return 'too_soon';
    return null;
  };

  const formatTimeSlotLabel = (time: string) => {
    const [hour, minute] = time.split(':').map(Number);
    const period = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minute.toString().padStart(2, '0')} ${period}`;
  };

  const generateTimeSlots = (date: string) => {
    if (!date) return [];

    const selectedDateObj = parseISO(date);
    const dayOfWeek = selectedDateObj.getDay();

    const slots = [];

    if ([1, 2, 3].includes(dayOfWeek)) {
      for (let hour = 11; hour < 20; hour++) {
        slots.push(`${hour.toString().padStart(2, '0')}:00`);
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    else if (dayOfWeek === 4) {
      for (let hour = 11; hour < 23; hour++) {
        slots.push(`${hour.toString().padStart(2, '0')}:00`);
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    else if ([5, 6].includes(dayOfWeek)) {
      for (let hour = 11; hour < 24; hour++) {
        slots.push(`${hour.toString().padStart(2, '0')}:00`);
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    else if (dayOfWeek === 0) {
      for (let hour = 17; hour < 23; hour++) {
        slots.push(`${hour.toString().padStart(2, '0')}:00`);
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }

    return slots;
  };

  const calculateEndTime = (startTime: string, duration: string): string => {
    if (!startTime || !duration) return '';

    const [hours, minutes] = startTime.split(':').map(Number);
    const durationMinutes = parseFloat(duration) * 60;

    const startTotalMinutes = hours * 60 + minutes;
    const endTotalMinutes = startTotalMinutes + durationMinutes;

    const endMinutes = endTotalMinutes % (24 * 60);
    const endHours = Math.floor(endMinutes / 60);
    const endMins = endMinutes % 60;

    return `${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`;
  };

  const calculateMaxDuration = (startTime: string): number => {
    if (!startTime) return 0;

    const [hour, minute] = startTime.split(':').map(Number);
    const startMinutes = hour * 60 + minute;

    const dayOfWeek = selectedDate ? parseISO(selectedDate).getDay() : 0;
    let closingHour = 23;
    let closingMinute = 0;

    if ([1, 2, 3].includes(dayOfWeek)) {
      closingHour = 20;
      closingMinute = 0;
    } else if (dayOfWeek === 4) {
      closingHour = 23;
      closingMinute = 0;
    } else if ([5, 6].includes(dayOfWeek)) {
      closingHour = 1;
      closingMinute = 0;
    } else if (dayOfWeek === 0) {
      closingHour = 23;
      closingMinute = 0;
    }

    let closingMinutes = closingHour * 60 + closingMinute;

    if ([5, 6].includes(dayOfWeek) && closingHour < 12) {
      if (startMinutes >= 11 * 60) {
        closingMinutes += 24 * 60;
      }
    }

    let maxAvailableMinutes = closingMinutes - startMinutes;

    if (!([5, 6].includes(dayOfWeek) && closingHour < 12 && startMinutes >= 11 * 60)) {
      if (maxAvailableMinutes < 0) {
        maxAvailableMinutes = 0;
      }
    }

    if (selectedRoom === 'small' && roomAvailability) {
      let maxRoomDuration = 0;

      ['small1', 'small2', 'small3'].forEach((roomId) => {
        const availableSlots = roomAvailability[roomId] || [];

        availableSlots.forEach((slot) => {
          const [slotStartHour, slotStartMinute] = slot.startTime.split(':').map(Number);
          const [slotEndHour, slotEndMinute] = slot.endTime.split(':').map(Number);
          let slotStartMinutes = slotStartHour * 60 + slotStartMinute;
          let slotEndMinutes = slotEndHour * 60 + slotEndMinute;

          if (slotEndMinutes < slotStartMinutes) {
            slotEndMinutes += 24 * 60;
          }
          if (slotStartHour < 6 && startMinutes >= 11 * 60) {
            slotStartMinutes += 24 * 60;
          }
          if (slotEndHour < 6 && startMinutes >= 11 * 60) {
            slotEndMinutes += 24 * 60;
          }

          if (startMinutes >= slotStartMinutes && startMinutes < slotEndMinutes) {
            const availableMinutes = slotEndMinutes - startMinutes;
            const availableHours = availableMinutes / 60;
            maxRoomDuration = Math.max(maxRoomDuration, availableHours);
          }
        });
      });

      if (maxRoomDuration > 0) {
        maxAvailableMinutes = Math.min(maxAvailableMinutes, maxRoomDuration * 60);
      } else {
        maxAvailableMinutes = 0;
      }
    } else {
      if (busyTimes.length > 0) {
        busyTimes.forEach((busy) => {
          const [busyStartHour, busyStartMinute] = busy.startTime.split(':').map(Number);
          const busyStartMinutes = busyStartHour * 60 + busyStartMinute;

          if (busyStartMinutes > startMinutes) {
            const availableMinutes = busyStartMinutes - startMinutes;
            maxAvailableMinutes = Math.min(maxAvailableMinutes, availableMinutes);
          }
        });
      }
    }

    const maxHours = maxAvailableMinutes / 60;

    if ([5, 6].includes(dayOfWeek)) {
      return Math.min(maxHours, 2);
    }

    return Math.min(maxHours, 5);
  };

  const getAvailableDurations = (): number[] => {
    const startTime = watch('startTime');
    if (!startTime) return [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

    const maxDuration = calculateMaxDuration(startTime);
    const durations: number[] = [];

    for (let i = 0.5; i <= maxDuration; i += 0.5) {
      durations.push(i);
    }

    return durations.length > 0 ? durations : [0.5, 1];
  };

  const handleDurationChange = (duration: string) => {
    setValue('duration', duration);

    const startTime = watch('startTime');
    if (startTime) {
      const endTime = calculateEndTime(startTime, duration);
      setValue('endTime', endTime);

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

  const handleStartTimeChange = (startTime: string) => {
    setValue('startTime', startTime);

    const duration = watch('duration');
    if (duration) {
      const maxDuration = calculateMaxDuration(startTime);
      const currentDuration = parseFloat(duration);

      if (currentDuration > maxDuration) {
        setValue('duration', '');
        setValue('endTime', '');
      } else {
        const endTime = calculateEndTime(startTime, duration);
        setValue('endTime', endTime);
        trigger('endTime');
      }
    }
    trigger('startTime');
  };

  const handleRoomSelection = (roomType: 'small' | 'large') => {
    setSelectedRoom(roomType);
    setValue('selectedRoom', roomType as 'small' | 'large');
    setBusyTimes([]);
    setValue('startTime', '');
    setValue('endTime', '');
    if (roomType === 'small') {
      setValue('guests', Math.min(watchedGuests || 4, 4));
    } else {
      setValue('guests', Math.max(watchedGuests || 1, 1));
    }
  };

  const nextStep = async () => {
    let isValid = false;

    if (currentStep === 1) {
      isValid = selectedDate !== '';
    } else if (currentStep === 2) {
      const startTime = watch('startTime');
      const duration = watch('duration');
      isValid = selectedRoom !== null && startTime !== '' && duration !== '';
    } else if (currentStep === 3) {
      const name = watch('name') || '';
      const phone = watch('phone') || '';
      const email = watch('email') || '';
      const guests = watch('guests') ?? 0;
      const dob = watch('dob') || '';
      isValid = name !== '' && isValidPhoneNumber(phone) && email !== '' && guests > 0 && dob !== '';
    } else if (currentStep === 4) {
      isValid = !!paymentBreakdown;
    } else if (currentStep === 5) {
      const termsAgreed = watch('termsAgreed');
      const depositNoticeAgreed = watch('depositNoticeAgreed');
      isValid = termsAgreed && depositNoticeAgreed;
    } else {
      isValid = await trigger();
    }

    if (isValid && currentStep < 5) {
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

  // Step Header Component
  const StepHeader = () => (
    <div className="border-b border-line pb-6 mb-8">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="flex items-start gap-6">
          <span className="font-display text-[48px] lg:text-[56px] text-red leading-none">
            {stepConfig[currentStep - 1].num}
          </span>
          <div>
            <div className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-1">
              {stepConfig[currentStep - 1].kicker}
            </div>
            <h2 className="font-display font-medium text-[28px] lg:text-[32px]">
              {stepConfig[currentStep - 1].title} <em className="font-normal">{stepConfig[currentStep - 1].titleItalic}</em>
            </h2>
          </div>
        </div>

        {/* Step Pills */}
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((step) => (
            <div
              key={step}
              className={`w-10 h-10 flex items-center justify-center font-display font-medium text-[14px] border transition-colors ${
                step === currentStep
                  ? 'bg-ink text-bg border-ink'
                  : step < currentStep
                  ? 'text-ink border-line-2'
                  : 'text-ink-3 border-line'
              }`}
            >
              {String(step).padStart(2, '0')}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit(onFormSubmit)}>
        {/* Step 1: Date Selection */}
        {currentStep === 1 && (
          <div className="bg-paper border border-line p-6 lg:p-10">
            <StepHeader />

            <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-0 lg:gap-0">
              {/* Left: Month Display */}
              <div className="lg:border-r border-line lg:pr-10 pb-8 lg:pb-0 mb-8 lg:mb-0">
                <div className="mb-10 lg:mb-12">
                  <h3
                    className="font-display font-medium leading-none whitespace-nowrap tracking-tight"
                    style={{ fontSize: 'clamp(34px, 4.2vw, 60px)' }}
                  >
                    {format(currentMonth, 'MMMM')}<span className="text-red">,</span>
                  </h3>
                  <p className="font-display italic text-[18px] lg:text-[20px] text-ink-2 mt-6 lg:mt-8">
                    {yearToWords(parseInt(format(currentMonth, 'yyyy'), 10))}
                  </p>
                </div>

                <p className="font-sans text-[14px] text-ink-2 leading-[1.6] mb-8">
                  Select your preferred date. Same-day reservations are welcome.
                </p>

                {/* Navigation Buttons */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={goToPreviousMonth}
                    className="w-11 h-11 border border-line-2 flex items-center justify-center hover:bg-ink hover:text-bg hover:border-ink transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={goToNextMonth}
                    className="w-11 h-11 border border-line-2 flex items-center justify-center hover:bg-ink hover:text-bg hover:border-ink transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Right: Calendar Grid */}
              <div className="lg:pl-10">
                {/* Day Headers */}
                <div className="grid grid-cols-7 border-b border-line">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                    <div key={day} className="py-3 text-center font-sans text-[10px] tracking-[0.24em] uppercase text-ink-3">
                      {day}
                    </div>
                  ))}
                </div>

                {/* Calendar Days */}
                <div className="grid grid-cols-7">
                  {generateCalendarDates().map((date, index) => {
                    const dateString = format(date, 'yyyy-MM-dd');
                    const isAvailable = isDateAvailable(date);
                    const isSelected = selectedDate === dateString;
                    const isCurrentMonth = isSameMonth(date, currentMonth);
                    const isBlocked = blockedDates.includes(dateString);

                    return (
                      <button
                        key={dateString}
                        type="button"
                        onClick={() => handleDateSelect(date)}
                        disabled={!isAvailable}
                        className={`h-[76px] p-3 border-b border-r border-line flex flex-col justify-between transition-colors ${
                          index % 7 === 0 ? 'border-l-0' : ''
                        } ${
                          isSelected
                            ? 'bg-ink text-bg'
                            : isBlocked && isCurrentMonth
                            ? 'bg-bg-2 text-ink-3 cursor-not-allowed'
                            : isAvailable && isCurrentMonth
                            ? 'bg-paper hover:bg-bg-2 cursor-pointer'
                            : isCurrentMonth
                            ? 'bg-bg-2 text-ink-3 cursor-not-allowed'
                            : 'bg-bg-2 text-ink-3'
                        }`}
                      >
                        <span className={`font-display text-[22px] ${isSelected ? 'text-bg' : isCurrentMonth && isAvailable ? 'text-ink' : 'text-ink-3'}`}>
                          {format(date, 'd')}
                        </span>
                        {isCurrentMonth && (
                          <span className={`font-sans text-[9px] tracking-[0.1em] uppercase ${isSelected ? 'text-bg/70' : 'text-ink-3'}`}>
                            {isBlocked ? 'blocked' : isAvailable ? (isSelected ? 'selected' : 'open') : ''}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {errors.date && (
              <p className="text-red text-sm mt-4">{errors.date.message}</p>
            )}

            {/* Footer */}
            <div className="flex justify-end mt-8 pt-6 border-t border-line">
              <button
                type="button"
                onClick={nextStep}
                disabled={!selectedDate || isSubmitting}
                className="bg-ink text-bg px-8 py-4 font-display italic text-[17px] inline-flex gap-3.5 items-center hover:bg-red transition-all hover:gap-5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Continue <span>→</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Room & Time Selection */}
        {currentStep === 2 && (
          <div className="bg-paper border border-line p-6 lg:p-10">
            <StepHeader />

            {/* Room Selection */}
            <div className="mb-8">
              <div className="flex justify-between items-center mb-3 pb-4 border-b border-line">
                <span className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2">Step 1 of 2</span>
                <span className="font-display italic text-[18px]">Choose your room</span>
              </div>
              <p className="font-sans text-[14px] text-ink-2 mb-5 leading-[1.5]">
                Pick the room that fits your group. Time slots appear after you select a room.
              </p>

              {/* Quick pick by group size */}
              <div className="mb-5 p-4 bg-bg border border-line">
                <p className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-3">Quick pick by guests</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => handleRoomSelection('small')}
                    className={`flex-1 py-3 px-4 border text-left transition-colors ${
                      selectedRoom === 'small'
                        ? 'border-red bg-bg-2 ring-1 ring-red/30'
                        : 'border-line bg-paper hover:bg-bg-2'
                    }`}
                  >
                    <span className="font-display text-[16px] text-ink">1–8 guests</span>
                    <span className="font-sans text-[12px] text-ink-2 block mt-0.5">→ Small room · $37/hr</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoomSelection('large')}
                    className={`flex-1 py-3 px-4 border text-left transition-colors ${
                      selectedRoom === 'large'
                        ? 'border-red bg-bg-2 ring-1 ring-red/30'
                        : 'border-line bg-paper hover:bg-bg-2'
                    }`}
                  >
                    <span className="font-display text-[16px] text-ink">9–15 guests</span>
                    <span className="font-sans text-[12px] text-ink-2 block mt-0.5">→ Large room · $47/hr</span>
                  </button>
                </div>
              </div>

              <p className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-3 mb-3 text-center">or tap a room</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      id: 'small' as const,
                      title: 'Small',
                      rooms: 'Rooms 2, 3, 4',
                      price: 37,
                      guests: '1–8 guests',
                      available: '3 rooms',
                    },
                    {
                      id: 'large' as const,
                      title: 'Large',
                      rooms: 'Room 1',
                      price: 47,
                      guests: '9–15 guests',
                      available: '1 room',
                    },
                  ] as const
                ).map((room) => {
                  const isSelected = selectedRoom === room.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => handleRoomSelection(room.id)}
                      aria-pressed={isSelected}
                      className={`p-5 border-2 text-left transition-all ${
                        isSelected
                          ? 'border-red bg-bg-2 shadow-[0_0_0_1px_rgba(180,58,44,0.15)]'
                          : 'border-line bg-paper hover:border-line-2 hover:bg-bg-2'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4 mb-4">
                        <div className="min-w-0">
                          {isSelected && (
                            <span className="inline-block font-sans text-[9px] tracking-[0.2em] uppercase text-red font-medium mb-2">
                              Selected
                            </span>
                          )}
                          <span className="block font-display font-bold text-[36px] sm:text-[40px] leading-none text-red">
                            {room.title}
                          </span>
                        </div>
                        <div className="flex flex-col items-end gap-3 shrink-0">
                          <div className="text-right">
                            <div className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-3">{room.rooms}</div>
                            <div className="font-display italic text-[17px] leading-tight mt-0.5">{room.title} Room</div>
                          </div>
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors ${
                              isSelected ? 'border-red bg-red text-white' : 'border-line-2 bg-paper'
                            }`}
                            aria-hidden
                          >
                            {isSelected && (
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </span>
                        </div>
                      </div>
                      <div className="border-t pt-4 border-line">
                        <div className="font-display font-medium text-[32px]">
                          ${room.price}
                          <span className="text-[16px] text-ink-2">/hr</span>
                        </div>
                        <p className="font-sans text-[13px] mt-2 text-ink-2">
                          {room.guests} · {room.available}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Selection */}
            <div className={`mb-8 transition-opacity ${selectedRoom ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
              <div className="flex justify-between items-center mb-4 pb-4 border-b border-line">
                <span className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2">Step 2 of 2</span>
                <span className="font-display italic text-[18px]">Pick start time</span>
              </div>

              {!selectedRoom && (
                <p className="font-sans text-[14px] text-ink-3 mb-4 p-4 bg-bg border border-line text-center">
                  Select a room above to see available times.
                </p>
              )}

              {selectedRoom && (
                <p className="font-sans text-[14px] text-ink-2 mb-4">
                  Showing times for your{' '}
                  <span className="text-ink font-medium">{selectedRoom === 'small' ? 'Small' : 'Large'}</span> room
                  {' · '}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRoom(null);
                      setBusyTimes([]);
                      setValue('startTime', '');
                      setValue('endTime', '');
                      setValue('duration', '');
                    }}
                    className="text-red underline underline-offset-2 hover:text-red-2"
                  >
                    change room
                  </button>
                </p>
              )}

              <div className="mb-4 p-4 bg-bg-2 border border-line">
                <p className="font-sans text-[14px] text-ink-2 leading-[1.6]">
                  Reservations must be made at least{' '}
                  <strong className="text-ink">{MIN_ADVANCE_BOOKING_HOURS} hours</strong> before your start time
                  (Minnesota time). Need a room sooner? Call{' '}
                  <a href="tel:+16123311260" className="text-red underline underline-offset-2 hover:text-red-2">
                    (612) 331-1260
                  </a>
                  .
                </p>
              </div>

              {selectedDate && (() => {
                const selectedDateObj = parseISO(selectedDate);
                const dayOfWeek = selectedDateObj.getDay();
                if ([5, 6].includes(dayOfWeek)) {
                  return (
                    <div className="mb-4 p-4 bg-bg-2 border border-line">
                      <p className="font-sans text-[14px] text-ink-2">
                        Friday and Saturday reservations are limited to maximum 2 hours. Hours: 11:00 AM - 1:00 AM.
                      </p>
                    </div>
                  );
                }
                return null;
              })()}

              {loadingBusyTimes && (
                <div className="text-ink-2 text-sm mb-4">Checking availability...</div>
              )}

              {/* Time Slots Grid */}
              <div className="grid grid-cols-4 lg:grid-cols-8 gap-px bg-line">
                {generateTimeSlots(selectedDate).map((time) => {
                  const blockReason = getTimeSlotBlockReason(time);
                  const isDisabled = blockReason !== null;
                  const isSelected = watch('startTime') === time;

                  return (
                    <button
                      key={time}
                      type="button"
                      onClick={() => !isDisabled && handleStartTimeChange(time)}
                      disabled={isDisabled}
                      className={`py-4 px-2 text-center transition-colors ${
                        isSelected
                          ? 'bg-bg-2 ring-1 ring-line-2'
                          : isDisabled
                          ? 'bg-paper text-ink-3 cursor-not-allowed'
                          : 'bg-paper hover:bg-bg-2'
                      }`}
                    >
                      <span className="font-display text-[17px] tabular-nums">{formatTimeSlotLabel(time)}</span>
                      {blockReason === 'busy' && (
                        <span className="block font-sans text-[9px] tracking-[0.1em] uppercase text-ink-3 mt-1">· busy</span>
                      )}
                      {blockReason === 'past' && (
                        <span className="block font-sans text-[9px] tracking-[0.1em] uppercase text-ink-3 mt-1">· past</span>
                      )}
                      {blockReason === 'too_soon' && (
                        <span className="block font-sans text-[9px] tracking-[0.1em] uppercase text-ink-3 mt-1">· too soon</span>
                      )}
                    </button>
                  );
                })}
              </div>
              {errors.startTime && (
                <p className="text-red text-sm mt-2">{errors.startTime.message}</p>
              )}
            </div>

            {/* Duration Selection */}
            <div className={`mb-8 transition-opacity ${selectedRoom ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
              <div className="flex justify-between items-center mb-4 pb-4 border-b border-line">
                <span className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2">Duration</span>
                <span className="font-display italic text-[18px]">How long?</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {getAvailableDurations().map((duration) => {
                  const isSelected = watch('duration') === String(duration);
                  return (
                    <button
                      key={duration}
                      type="button"
                      onClick={() => handleDurationChange(String(duration))}
                      disabled={!watch('startTime')}
                      className={`px-6 py-3 border transition-colors ${
                        isSelected
                          ? 'bg-bg-2 border-line-2'
                          : 'bg-paper border-line hover:bg-bg-2 hover:border-line-2'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      <span className="font-display text-[17px]">{duration} {duration === 1 ? 'hour' : 'hours'}</span>
                    </button>
                  );
                })}
              </div>

              {watch('startTime') && (
                <p className="font-sans text-[14px] text-ink-2 mt-3">
                  Maximum available: {calculateMaxDuration(watch('startTime'))} hours
                </p>
              )}

              {watch('startTime') && watch('duration') && (
                <p className="font-sans text-[14px] text-ink-2 mt-2">
                  End time: <span className="text-ink font-medium">{formatTimeSlotLabel(calculateEndTime(watch('startTime'), watch('duration')))}</span>
                </p>
              )}

              {errors.duration && (
                <p className="text-red text-sm mt-2">{errors.duration.message}</p>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-between items-center mt-8 pt-6 border-t border-line">
              <button
                type="button"
                onClick={prevStep}
                className="font-sans text-[14px] text-ink-2 hover:text-ink transition-colors"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={nextStep}
                disabled={!selectedRoom || !watch('startTime') || !watch('duration') || isSubmitting}
                className="bg-ink text-bg px-8 py-4 font-display italic text-[17px] inline-flex gap-3.5 items-center hover:bg-red transition-all hover:gap-5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Continue <span>→</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Guest Information */}
        {currentStep === 3 && (
          <div className="bg-paper border border-line p-6 lg:p-10">
            <StepHeader />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-6">
              {/* Full Name */}
              <div>
                <label className="block font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-2">Full Name *</label>
                <input
                  {...register('name')}
                  className="w-full bg-paper border border-line p-4 font-display text-[18px] placeholder:italic placeholder:text-ink-3 focus:border-ink focus:outline-none transition-colors"
                  placeholder="Enter your full name"
                />
                {errors.name && <p className="text-red text-sm mt-1">{errors.name.message}</p>}
              </div>

              {/* Phone */}
              <div>
                <label className="block font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-2">Phone Number *</label>
                <input
                  {...register('phone', {
                    onChange: (event) => {
                      const digits = normalizePhoneDigits(event.target.value).slice(0, 10);
                      setValue('phone', digits, { shouldValidate: true });
                    },
                  })}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  className="w-full bg-paper border border-line p-4 font-display text-[18px] placeholder:italic placeholder:text-ink-3 focus:border-ink focus:outline-none transition-colors"
                  placeholder="6123311260"
                />
                <p className="font-sans text-[12px] text-ink-3 mt-1">10 digits only — no spaces or dashes</p>
                {errors.phone && <p className="text-red text-sm mt-1">{errors.phone.message}</p>}
              </div>

              {/* Email */}
              <div>
                <label className="block font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-2">Email *</label>
                <input
                  {...register('email')}
                  type="email"
                  className="w-full bg-paper border border-line p-4 font-display text-[18px] placeholder:italic placeholder:text-ink-3 focus:border-ink focus:outline-none transition-colors"
                  placeholder="your@email.com"
                />
                {errors.email && <p className="text-red text-sm mt-1">{errors.email.message}</p>}
              </div>

              {/* Party Size */}
              <div>
                <label className="block font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-2">Party Size *</label>
                <select
                  {...register('guests', { valueAsNumber: true })}
                  className="w-full bg-paper border border-line p-4 font-display text-[18px] focus:border-ink focus:outline-none transition-colors"
                >
                  {Array.from({ length: selectedRoom === 'small' ? 8 : 15 }, (_, i) => i + 1).map((num) => (
                    <option key={num} value={num}>
                      {num} {num === 1 ? 'guest' : 'guests'}
                    </option>
                  ))}
                </select>
                {errors.guests && <p className="text-red text-sm mt-1">{errors.guests.message}</p>}
              </div>

              {/* Date of Birth */}
              <div>
                <label className="block font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-2">Date of Birth *</label>
                <input
                  {...register('dob')}
                  type="date"
                  className="w-full bg-paper border border-line p-4 font-display text-[18px] focus:border-ink focus:outline-none transition-colors"
                />
                {errors.dob && <p className="text-red text-sm mt-1">{errors.dob.message}</p>}
              </div>

              {/* Notes - Full Width */}
              <div className="lg:col-span-2">
                <label className="block font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-2">Special Requests</label>
                <textarea
                  {...register('notes')}
                  rows={4}
                  className="w-full bg-paper border border-line p-4 font-sans text-[14px] leading-[1.5] placeholder:text-ink-3 focus:border-ink focus:outline-none transition-colors resize-none"
                  placeholder="Any special requests or notes..."
                />
              </div>

              {/* Important Notice - Full Width */}
              <div className="lg:col-span-2">
                <div className="bg-bg-2 border border-line p-5">
                  <div className="font-sans text-[10px] tracking-[0.24em] uppercase text-red mb-3">Important Notice</div>
                  <ul className="font-sans text-[13px] text-ink-2 leading-[1.6] space-y-2 list-disc pl-5">
                    <li>
                      All information you provide is collected solely to verify your identity at the time of your reservation and will not be used for any other purpose.
                    </li>
                    <li>
                      Providing inaccurate or incomplete information may result in your reservation request being denied or cancelled without notice.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-between items-center mt-8 pt-6 border-t border-line">
              <button
                type="button"
                onClick={prevStep}
                className="font-sans text-[14px] text-ink-2 hover:text-ink transition-colors"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={nextStep}
                disabled={isSubmitting}
                className="bg-ink text-bg px-8 py-4 font-display italic text-[17px] inline-flex gap-3.5 items-center hover:bg-red transition-all hover:gap-5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Continue <span>→</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Review & Confirm */}
        {currentStep === 4 && (
          <div className="bg-paper border border-line p-6 lg:p-10">
            <StepHeader />

            <div className="mb-8 p-5 bg-red/[0.06] border-2 border-red">
              <p className="font-sans text-[10px] tracking-[0.24em] uppercase text-red mb-2">
                Submit before you pay
              </p>
              <p className="font-sans text-[14px] text-ink leading-[1.6]">
                <strong>Do not send your deposit yet.</strong> Complete the next step and submit your reservation first.
                Payment instructions will appear on the confirmation screen after you submit.
              </p>
              <p className="font-sans text-[13px] text-ink-2 mt-2 leading-[1.6]">
                Sending payment before submitting will <strong className="text-ink">not</strong> create a reservation — we will not be able to match your payment to a booking.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              {/* Left: Summary */}
              <div>
                <div className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-4">Reservation Summary</div>

                <div className="space-y-0">
                  {[
                    { label: 'Date', value: selectedDate && format(parseISO(selectedDate), 'EEEE, MMMM dd, yyyy') },
                    { label: 'Time', value: `${formatTimeSlotLabel(watch('startTime'))} - ${formatTimeSlotLabel(watch('endTime'))}` },
                    { label: 'Room', value: selectedRoom === 'small' ? 'Small Room' : 'Large Room' },
                    { label: 'Guests', value: `${watch('guests')} ${watch('guests') === 1 ? 'guest' : 'guests'}` },
                    { label: 'Name', value: watch('name') },
                    { label: 'Phone', value: watch('phone') },
                  ].map((item, i) => (
                    <div key={i} className="grid grid-cols-[130px_1fr] py-3 border-b border-line">
                      <span className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2">{item.label}</span>
                      <span className="font-display text-[18px]">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Totals */}
              <div>
                <div className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-4">Payment Details</div>

                {paymentBreakdown && (() => {
                  const { pricePerHour, totalPrice, depositAmount, dueAtVenue } = paymentBreakdown;
                  const duration = parseFloat(watchedDuration || '0');

                  return (
                    <>
                      <div className="space-y-0">
                        {[
                          { label: 'Hourly rate', value: `$${pricePerHour}` },
                          { label: 'Duration', value: `${duration} ${duration === 1 ? 'hour' : 'hours'}` },
                          { label: 'Room total', value: `$${totalPrice.toFixed(2)}` },
                        ].map((item, i) => (
                          <div key={i} className="grid grid-cols-[130px_1fr] py-3 border-b border-line">
                            <span className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2">{item.label}</span>
                            <span className="font-display text-[18px]">{item.value}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-5 p-5 bg-bg-2 border border-line">
                        <p className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-1">
                          Deposit — due after you submit
                        </p>
                        <p className="font-sans text-[13px] text-ink-2 mb-4 leading-[1.5]">
                          After submitting, send <strong className="text-ink">exactly this amount</strong> via Venmo or Zelle within 12 hours to secure your reservation.
                        </p>
                        <div className="flex justify-between items-end gap-4">
                          <p className="font-sans text-[12px] text-ink-3 leading-[1.5]">
                            Includes tax on deposit
                            <br />
                            <span className="text-ink-2">(≈30% of room total)</span>
                          </p>
                          <span className="font-display font-medium text-[36px] text-ink leading-none shrink-0">
                            ${depositAmount.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 pt-4 border-t border-line">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <span className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2">
                              Due at venue
                            </span>
                            <p className="font-sans text-[12px] text-ink-3 mt-1 leading-[1.5]">
                              Remaining balance · pay when you arrive
                            </p>
                          </div>
                          <span className="font-display text-[22px] text-ink-2 shrink-0">
                            ${dueAtVenue.toFixed(2)} + tax
                          </span>
                        </div>
                        <p className="font-sans text-[11px] text-ink-3 mt-3 leading-[1.5]">
                          This is <strong className="text-ink-2">not</strong> your deposit. Your deposit (${depositAmount.toFixed(2)}) is paid separately and is already deducted from the room total above.
                        </p>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="mt-8 p-5 bg-bg-2 border border-line">
              <div className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-2 mb-3">What happens next</div>
              <ol className="font-sans text-[13px] text-ink-2 leading-[1.7] space-y-2 list-decimal pl-5">
                <li>Continue to review our terms and submit your reservation.</li>
                <li>On the confirmation screen, choose Venmo or Zelle and send your deposit.</li>
                <li>Include your name and reservation date in the payment memo.</li>
                <li>We&apos;ll confirm your booking once your deposit is verified.</li>
              </ol>
            </div>

            {/* Footer */}
            <div className="flex justify-between items-center mt-8 pt-6 border-t border-line">
              <button
                type="button"
                onClick={prevStep}
                className="font-sans text-[14px] text-ink-2 hover:text-ink transition-colors"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={nextStep}
                disabled={!paymentBreakdown || isSubmitting}
                className="bg-ink text-bg px-8 py-4 font-display italic text-[17px] inline-flex gap-3.5 items-center hover:bg-red transition-all hover:gap-5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Continue to terms <span>→</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Terms & Conditions */}
        {currentStep === 5 && (
          <div className="bg-paper border border-line p-6 lg:p-10">
            <StepHeader />

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-10">
              {/* Left Lead */}
              <div>
                <h3 className="font-display italic text-[26px] text-red mb-4">Before you submit</h3>
                <p className="font-sans text-[14px] text-ink-2 leading-[1.6]">
                  Please read and acknowledge our deposit payment policy and terms of service.
                  After you submit, you&apos;ll be taken to a confirmation screen with payment instructions.
                </p>
              </div>

              {/* Right List */}
              <div className="space-y-6">
                {/* Deposit & Payment */}
                <div>
                  <h4 className="font-display italic text-[22px] text-red mb-3">Deposit & payment</h4>
                  <ul className="space-y-2">
                    {[
                      'Include your name and reservation date in the payment note/memo.',
                      'Deposit must be sent within 12 hours of making your reservation.',
                      'Reservations without payment within 12 hours will be automatically cancelled.',
                      'Please double-check the recipient account (Venmo @koreamn / Zelle SUHYA LLC) before sending. We are not responsible for deposits sent to the wrong account and such payments cannot be used to confirm your reservation.',
                    ].map((item, i) => (
                      <li key={i} className="flex gap-3 pb-2 border-b border-line">
                        <span className="text-red">·</span>
                        <span className="font-sans text-[14px] text-ink-2">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Cancellations */}
                <div>
                  <h4 className="font-display italic text-[22px] text-red mb-3">Cancellations</h4>
                  <ul className="space-y-2">
                    {[
                      'Cancel 12+ hours before: full deposit refund.',
                      'Cancel less than 12 hours before: deposit NOT refunded.',
                      'No-shows forfeit the deposit.',
                    ].map((item, i) => (
                      <li key={i} className="flex gap-3 pb-2 border-b border-line">
                        <span className="text-red">·</span>
                        <span className="font-sans text-[14px] text-ink-2">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* House Notes */}
                <div>
                  <h4 className="font-display italic text-[22px] text-red mb-3">House notes</h4>
                  <ul className="space-y-2">
                    {[
                      'You are responsible for any damages or cleaning fees.',
                      'No outside food or drinks allowed.',
                      'Management reserves the right to refuse service.',
                    ].map((item, i) => (
                      <li key={i} className="flex gap-3 pb-2 border-b border-line">
                        <span className="text-red">·</span>
                        <span className="font-sans text-[14px] text-ink-2">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Reservation Confirmation */}
                <div>
                  <h4 className="font-display italic text-[22px] text-red mb-3">Reservation confirmation</h4>
                  <ul className="space-y-2">
                    {[
                      'Once your deposit is verified and your booking is approved, a Google Calendar event invitation will be sent automatically to the email address you provided.',
                      'Your reservation is not considered confirmed until you receive that Google Calendar invitation — please accept it to lock in your time slot.',
                      'If you do not receive the calendar invitation within 24 hours of submitting payment, check your spam folder first, then call us at (612) 331-1260.',
                      'Make sure the email address you entered is correct and able to receive Google Calendar invites — typos will delay or prevent confirmation.',
                    ].map((item, i) => (
                      <li key={i} className="flex gap-3 pb-2 border-b border-line">
                        <span className="text-red">·</span>
                        <span className="font-sans text-[14px] text-ink-2">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Checkboxes */}
            <div className="mt-10 space-y-4">
              <label className="flex items-start gap-4 p-4 bg-bg-2 border border-line cursor-pointer hover:bg-bg transition-colors">
                <div className="relative mt-0.5">
                  <input
                    {...register('depositNoticeAgreed')}
                    type="checkbox"
                    className="peer sr-only"
                  />
                  <div className="w-[22px] h-[22px] border border-line-2 bg-paper peer-checked:bg-ink peer-checked:border-ink transition-colors flex items-center justify-center">
                    <span className="text-bg font-display italic text-[14px] opacity-0 peer-checked:opacity-100">✓</span>
                  </div>
                </div>
                <span className="font-sans text-[14px] text-ink-2">
                  I understand and acknowledge the deposit payment notice. I will include my name and reservation date in the payment note/memo. *
                </span>
              </label>
              {errors.depositNoticeAgreed && (
                <p className="text-red text-sm">{errors.depositNoticeAgreed.message}</p>
              )}

              <label className="flex items-start gap-4 p-4 bg-bg-2 border border-line cursor-pointer hover:bg-bg transition-colors">
                <div className="relative mt-0.5">
                  <input
                    {...register('termsAgreed')}
                    type="checkbox"
                    className="peer sr-only"
                  />
                  <div className="w-[22px] h-[22px] border border-line-2 bg-paper peer-checked:bg-ink peer-checked:border-ink transition-colors flex items-center justify-center">
                    <span className="text-bg font-display italic text-[14px] opacity-0 peer-checked:opacity-100">✓</span>
                  </div>
                </div>
                <span className="font-sans text-[14px] text-ink-2">
                  I agree to the terms and conditions *
                </span>
              </label>
              {errors.termsAgreed && (
                <p className="text-red text-sm">{errors.termsAgreed.message}</p>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-between items-center mt-8 pt-6 border-t border-line">
              <button
                type="button"
                onClick={prevStep}
                className="font-sans text-[14px] text-ink-2 hover:text-ink transition-colors"
              >
                ← Back
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-ink text-bg px-8 py-4 font-display italic text-[17px] inline-flex gap-3.5 items-center hover:bg-red transition-all hover:gap-5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Reservation'} <span>→</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
