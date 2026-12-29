import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { useSalon } from '../../context/SalonContext';
import { Appointment, DAY_LABELS } from '../../types/salon';
import {
  addDaysISO,
  BookedSlotRange,
  formatAvailableDaysSummary,
  formatDateDisplay,
  formatHoursSummary,
  formatTime12Hour,
  getDayKeyFromISO,
  getSlotsWithAvailability,
  getTodayISO,
} from '../../utils/schedule';
import { getBarberServices } from '../../utils/barberServices';
import { MediaFallback } from '../shared/MediaFallback';
import { StatusLabel } from '../shared/StatusLabel';
import { StarRatingBadge } from '../shared/StarRating';

interface BookingWizardProps {
  initialBarberId?: string | null;
  initialServiceId?: string | null;
  onComplete: () => void;
}

const STEPS = [
  'Barber',
  'Date',
  'Time Slot',
  'Details',
  'Confirm',
] as const;

export const BookingWizard: React.FC<BookingWizardProps> = ({
  initialBarberId,
  initialServiceId,
  onComplete,
}) => {
  const {
    barbers,
    schedules,
    services,
    bookedSlots,
    currentCustomer,
    currentUser,
    bookAppointment,
  } = useSalon();

  const approvedBarbers = useMemo(
    () =>
      barbers.filter(
        (b) => b.approvalStatus === 'approved' && b.profileCompleted && b.isActive
      ),
    [barbers]
  );

  // Convert PII-free live booking_slots into overlap-aware ranges
  const liveSlotLocks = useMemo<BookedSlotRange[]>(
    () =>
      bookedSlots
        .filter((s) => s.active)
        .map((s) => ({
          barberId: s.barberId,
          date: s.date,
          timeSlot: s.timeSlot,
          endTime: s.endTime,
          durationMinutes: s.durationMinutes || 15,
          appointmentId: s.appointmentId,
        })),
    [bookedSlots]
  );

  const [step, setStep] = useState<number>(initialBarberId ? 2 : 1);
  const [selectedBarberId, setSelectedBarberId] = useState<string>(
    initialBarberId || approvedBarbers[0]?.id || ''
  );
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    initialServiceId || ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(addDaysISO(getTodayISO(), 1));
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(
    currentCustomer?.fullName || currentUser?.fullName || ''
  );
  const [customerPhone, setCustomerPhone] = useState<string>(
    currentCustomer?.phone || currentUser?.phone || ''
  );
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    if (initialBarberId && approvedBarbers.some((b) => b.id === initialBarberId)) {
      setSelectedBarberId(initialBarberId);
    } else if (!selectedBarberId && approvedBarbers[0]) {
      setSelectedBarberId(approvedBarbers[0].id);
    }
  }, [initialBarberId, approvedBarbers, selectedBarberId]);

  const selectedBarber = approvedBarbers.find((b) => b.id === selectedBarberId);
  const barberServices = useMemo(
    () => getBarberServices(selectedBarber, services),
    [selectedBarber, services]
  );

  useEffect(() => {
    if (barberServices.length === 0) {
      if (selectedServiceId) setSelectedServiceId('');
      return;
    }
    if (initialServiceId && barberServices.some((s) => s.id === initialServiceId)) {
      if (!selectedServiceId) setSelectedServiceId(initialServiceId);
      return;
    }
    if (!barberServices.some((s) => s.id === selectedServiceId)) {
      setSelectedServiceId(barberServices[0].id);
    }
  }, [initialServiceId, barberServices, selectedServiceId]);

  useEffect(() => {
    if (!customerName && (currentCustomer?.fullName || currentUser?.fullName)) {
      setCustomerName(currentCustomer?.fullName || currentUser?.fullName || '');
    }
    if (!customerPhone && (currentCustomer?.phone || currentUser?.phone)) {
      setCustomerPhone(currentCustomer?.phone || currentUser?.phone || '');
    }
  }, [currentCustomer, currentUser, customerName, customerPhone]);

  const selectedService = barberServices.find((s) => s.id === selectedServiceId);
  const barberSchedule = selectedBarberId ? schedules[selectedBarberId] : undefined;

  const slotList = useMemo(() => {
    if (!barberSchedule || !selectedDate) return [];
    return getSlotsWithAvailability(
      barberSchedule,
      selectedDate,
      liveSlotLocks,
      selectedService?.durationMinutes
    );
  }, [barberSchedule, selectedDate, liveSlotLocks, selectedService?.durationMinutes]);

  const availableSlots = useMemo(
    () => slotList.filter((s) => s.status === 'available'),
    [slotList]
  );

  // Clear stale slot selection if schedule, duration, or date changes or slot gets booked
  useEffect(() => {
    if (selectedTimeSlot && !availableSlots.some((s) => s.start === selectedTimeSlot)) {
      setSelectedTimeSlot('');
    }
  }, [availableSlots, selectedTimeSlot]);

  const selectedDayKey = selectedDate ? getDayKeyFromISO(selectedDate) : null;
  const selectedDayConfig = selectedDayKey ? barberSchedule?.days[selectedDayKey] : null;

  const quickDates = useMemo(() => {
    const today = getTodayISO();
    return Array.from({ length: 10 }, (_, i) => {
      const iso = addDaysISO(today, i);
      const dayKey = getDayKeyFromISO(iso);
      const daySched = barberSchedule?.days[dayKey];
      const count = barberSchedule
        ? getSlotsWithAvailability(
            barberSchedule,
            iso,
            liveSlotLocks,
            selectedService?.durationMinutes
          ).filter((s) => s.status === 'available').length
        : 0;
      const [, m, d] = iso.split('-');
      const weekdayShort = new Date(
        Number(iso.slice(0, 4)),
        Number(m) - 1,
        Number(d)
      ).toLocaleDateString('en-US', { weekday: 'short' });
      return {
        iso,
        weekdayShort,
        dayNum: d,
        enabled: Boolean(daySched?.enabled && daySched.periods.length > 0),
        slotCount: count,
      };
    });
  }, [barberSchedule, liveSlotLocks, selectedService?.durationMinutes]);

  const handleConfirmBooking = async () => {
    if (submitting) return;
    setError('');
    if (!selectedBarberId || !selectedServiceId || !selectedDate || !selectedTimeSlot) {
      setError('Please complete all steps before confirming.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setError('Please provide your full name and phone number.');
      return;
    }
    setSubmitting(true);
    const res = await bookAppointment({
      barberId: selectedBarberId,
      serviceId: selectedServiceId,
      date: selectedDate,
      timeSlot: selectedTimeSlot,
      customerName,
      customerPhone,
      notes,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Unable to confirm booking.');
      return;
    }
    if (res.appointment) {
      setConfirmedAppointment(res.appointment);
    }
  };

  if (confirmedAppointment) {
    return (
      <div className="mx-auto max-w-2xl border border-black/15 bg-white p-6 sm:p-10">
        <div className="flex flex-col items-center text-center">
          <CheckCircle2 className="h-12 w-12 text-[#B8924A]" strokeWidth={1.6} />
          <p className="mt-4 text-xs font-medium text-[#8C6A28]">
            Booking Request Received
          </p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#0D0D0F]">
            Reservation Confirmed
          </h2>
          <p className="mt-2 max-w-md text-sm text-black/65">
            Your unique booking ID has been generated and sent to {confirmedAppointment.barberName} for approval.
          </p>
        </div>

        <div className="mt-8 divide-y divide-black/10 border border-black/10 bg-[#F7F7F5]">
          {[
            { label: 'Booking ID', value: confirmedAppointment.id, mono: true },
            { label: 'Barber', value: confirmedAppointment.barberName },
            { label: 'Service', value: `${confirmedAppointment.serviceName} (${confirmedAppointment.servicePrice} QAR)` },
            { label: 'Date', value: formatDateDisplay(confirmedAppointment.date) },
            {
              label: 'Time',
              value: `${formatTime12Hour(confirmedAppointment.timeSlot)} – ${formatTime12Hour(confirmedAppointment.endTime)}`,
              mono: true,
            },
            { label: 'Customer', value: `${confirmedAppointment.customerName} · ${confirmedAppointment.customerPhone}` },
          ].map((row) => (
            <div
              key={row.label}
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"
            >
              <span className="text-black/55">{row.label}</span>
              <span className={`font-medium text-[#0D0D0F] ${row.mono ? 'font-mono tabular-nums' : ''}`}>
                {row.value}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between px-5 py-3.5 text-sm">
            <span className="text-black/55">Status</span>
            <StatusLabel status={confirmedAppointment.status} />
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            onClick={onComplete}
            className="bg-[#0D0D0F] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#B8924A] hover:text-[#0D0D0F]"
          >
            View My Appointments
          </button>
          <button
            onClick={() => {
              setConfirmedAppointment(null);
              setSelectedTimeSlot('');
              setNotes('');
              setStep(1);
            }}
            className="border border-black/20 px-6 py-3 text-sm font-semibold text-[#0D0D0F] hover:border-[#0D0D0F]"
          >
            Book Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Step indicator */}
      <div className="grid grid-cols-5 border border-black/10 bg-white">
        {STEPS.map((label, idx) => {
          const stepNum = idx + 1;
          const active = step === stepNum;
          const done = step > stepNum;
          return (
            <button
              key={label}
              onClick={() => {
                if (stepNum < step) setStep(stepNum);
              }}
              className={`border-b-2 px-2 py-3 text-center text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#B8924A] bg-[#F8F4EB] text-[#0D0D0F]'
                  : done
                  ? 'border-[#0D0D0F] bg-white text-[#0D0D0F]'
                  : 'border-transparent bg-white text-black/40'
              }`}
            >
              <span className="font-mono tabular-nums">{stepNum}.</span>{' '}
              <span className="hidden sm:inline">{label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-center gap-2 border border-[#991B1B]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="border border-black/10 bg-white p-6 sm:p-8 lg:col-span-8">
          {/* Step 1: Select Barber & Service */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0D0D0F]">
                  Step 1: Choose a Barber
                </h2>
                <p className="mt-1 text-sm text-black/60">
                  Select an approved barber and service to view real-time open slots.
                </p>
              </div>

              {approvedBarbers.length === 0 ? (
                <div className="border border-dashed border-black/20 bg-[#F7F7F5] px-5 py-8 text-center">
                  <p className="font-display text-lg font-semibold text-[#0D0D0F]">
                    No approved barbers available yet
                  </p>
                  <p className="mt-1 text-xs text-black/60">
                    Registered barbers appear here automatically once Admin approves their profile.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {approvedBarbers.map((barber) => {
                    const isSelected = barber.id === selectedBarberId;
                    const sched = schedules[barber.id];
                    return (
                      <button
                        key={barber.id}
                        type="button"
                        onClick={() => setSelectedBarberId(barber.id)}
                        className={`flex flex-col border p-4 text-left transition-colors ${
                          isSelected
                            ? 'border-[#B8924A] bg-[#F8F4EB]'
                            : 'border-black/15 bg-white hover:border-black/40'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-14 w-14 shrink-0 overflow-hidden bg-[#16161A]">
                            <MediaFallback
                              src={barber.avatarUrl}
                              alt={barber.fullName}
                              label={barber.fullName}
                              variant="barber"
                              compact
                              className="h-full w-full object-cover object-top"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-display text-lg font-semibold text-[#0D0D0F]">
                              {barber.fullName}
                            </p>
                            <p className="truncate text-xs text-black/65">
                              {barber.gender} · <span className="font-mono">{barber.phone}</span>
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#061C5C] tabular-nums">
                              Base rate: {barber.rateQar} QAR
                            </p>
                            <div className="mt-1">
                              <StarRatingBadge
                                rating={barber.rating}
                                count={barber.reviewCount}
                                size="xs"
                              />
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 border-t border-black/10 pt-2.5 text-xs text-black/60">
                          {formatAvailableDaysSummary(sched)} ·{' '}
                          <span className="font-mono tabular-nums">{formatHoursSummary(sched)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pt-2">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <label className="text-xs font-semibold text-[#0D0D0F]">
                    Select Service{selectedBarber ? ` from ${selectedBarber.fullName}` : ''}
                  </label>
                  <span className="font-mono text-[11px] text-black/50">Prices in QAR</span>
                </div>
                {barberServices.length === 0 ? (
                  <div className="border border-dashed border-black/20 bg-[#F7F7F5] px-5 py-6 text-center">
                    <p className="text-sm font-semibold text-[#0D0D0F]">
                      No services configured for this barber yet
                    </p>
                    <p className="mt-1 text-xs text-black/60">
                      This barber can select their services and QAR prices under Barber Portal → My Profile.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {barberServices.map((svc) => {
                      const active = svc.id === selectedServiceId;
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => setSelectedServiceId(svc.id)}
                          className={`flex items-center justify-between gap-2 border px-4 py-3 text-left text-sm transition-colors ${
                            active
                              ? 'border-[#0D0D0F] bg-[#0D0D0F] text-white'
                              : 'border-black/15 bg-white text-[#0D0D0F] hover:border-[#B8924A]'
                          }`}
                        >
                          <span className="truncate font-medium">{svc.name}</span>
                          <span
                            className={`shrink-0 font-mono text-xs tabular-nums ${
                              active ? 'text-[#D4B06A]' : 'text-[#061C5C] font-semibold'
                            }`}
                          >
                            {svc.price} QAR · {svc.durationMinutes}m
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Select Date */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0D0D0F]">
                  Step 2: Select a Date
                </h2>
                <p className="mt-1 text-sm text-black/60">
                  Unavailable days for {selectedBarber?.fullName} are clearly marked.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#0D0D0F]">
                  Quick Pick (Next 10 Days)
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {quickDates.map((qd) => {
                    const selected = qd.iso === selectedDate;
                    return (
                      <button
                        key={qd.iso}
                        type="button"
                        onClick={() => setSelectedDate(qd.iso)}
                        className={`flex flex-col items-center border px-3 py-3 text-center transition-colors ${
                          selected
                            ? 'border-[#0D0D0F] bg-[#0D0D0F] text-white'
                            : !qd.enabled
                            ? 'border-black/10 bg-[#F7F7F5] text-black/35'
                            : 'border-black/15 bg-white text-[#0D0D0F] hover:border-[#B8924A]'
                        }`}
                      >
                        <span className="text-[11px] font-medium">{qd.weekdayShort}</span>
                        <span className="mt-0.5 font-mono text-lg font-medium tabular-nums">
                          {qd.dayNum}
                        </span>
                        <span
                          className={`mt-1 text-[11px] tabular-nums ${
                            selected
                              ? 'text-[#D4B06A]'
                              : !qd.enabled
                              ? 'text-black/35'
                              : qd.slotCount === 0
                              ? 'text-[#991B1B]'
                              : 'text-[#8C6A28]'
                          }`}
                        >
                          {!qd.enabled
                            ? 'Closed'
                            : qd.slotCount === 0
                            ? 'Full'
                            : `${qd.slotCount} open`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#0D0D0F]">
                  Or choose any date
                </label>
                <input
                  type="date"
                  min={getTodayISO()}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full max-w-xs border border-black/20 px-3.5 py-2.5 font-mono text-sm focus:border-[#B8924A] focus:outline-none"
                />
              </div>

              {selectedDayKey && selectedDayConfig && (
                <div className="border border-black/10 bg-[#F7F7F5] px-4 py-3 text-xs text-black/75">
                  <span className="font-semibold text-[#0D0D0F]">
                    {DAY_LABELS[selectedDayKey]}:
                  </span>{' '}
                  {selectedDayConfig.enabled && selectedDayConfig.periods.length > 0 ? (
                    <span className="font-mono tabular-nums">
                      {selectedDayConfig.periods
                        .map((p) => `${formatTime12Hour(p.start)} – ${formatTime12Hour(p.end)}`)
                        .join(' , ')}
                      {selectedDayConfig.breaks.length > 0 && (
                        <>
                          {' · Breaks: '}
                          {selectedDayConfig.breaks
                            .map((b) => `${formatTime12Hour(b.start)}–${formatTime12Hour(b.end)}`)
                            .join(', ')}
                        </>
                      )}
                    </span>
                  ) : (
                    <span className="font-medium text-[#991B1B]">
                      UNAVAILABLE — Please choose another date.
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Available & Booked Time Slots */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0D0D0F]">
                  Step 3: Choose an Available Time
                </h2>
                <p className="mt-1 text-sm text-black/60">
                  Showing {selectedService?.durationMinutes || barberSchedule?.slotDurationMinutes || 45}-minute slots for{' '}
                  {selectedBarber?.fullName} on {formatDateDisplay(selectedDate)}. Already-booked slots are marked <strong>Booked</strong> and locked to prevent double bookings.
                </p>
              </div>

              {slotList.length === 0 ? (
                <div className="border border-black/10 bg-[#F7F7F5] p-8 text-center">
                  <Clock className="mx-auto h-7 w-7 text-black/35" />
                  <p className="mt-3 text-sm font-semibold text-[#0D0D0F]">
                    No time slots available on this date
                  </p>
                  <p className="mt-1 text-xs text-black/60">
                    The barber may be marked UNAVAILABLE, on break, or past today&apos;s hours. Try another day.
                  </p>
                  <button
                    onClick={() => setStep(2)}
                    className="mt-4 border border-black/20 bg-white px-4 py-2 text-xs font-semibold text-[#0D0D0F] hover:border-[#0D0D0F]"
                  >
                    Choose Different Date
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {slotList.map((slot) => {
                      const isBooked = slot.status === 'booked';
                      const active = !isBooked && selectedTimeSlot === slot.start;
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          disabled={isBooked}
                          onClick={() => {
                            if (!isBooked) setSelectedTimeSlot(slot.start);
                          }}
                          className={`border px-3 py-3 text-center transition-colors ${
                            isBooked
                              ? 'cursor-not-allowed border-black/10 bg-[#F3F3EF] text-black/40 line-through'
                              : active
                              ? 'border-[#061C5C] bg-[#061C5C] text-[#F5C518]'
                              : 'border-black/15 bg-white text-[#0D0D0F] hover:border-[#B8924A] hover:bg-[#F8F4EB]'
                          }`}
                        >
                          <span className="block font-mono text-sm font-medium tabular-nums">
                            {slot.label}
                          </span>
                          <span
                            className={`mt-0.5 block text-[10px] font-semibold uppercase tracking-wide no-underline ${
                              isBooked
                                ? 'text-[#991B1B]'
                                : active
                                ? 'text-white/85'
                                : 'text-[#15803D]'
                            }`}
                          >
                            {isBooked ? 'Booked' : 'Open'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {availableSlots.length === 0 && (
                    <div className="border border-[#991B1B]/25 bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
                      All slots on this date are already booked. Please choose another date.
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Step 4: Customer Details */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0D0D0F]">
                  Step 4: Your Contact Details
                </h2>
                <p className="mt-1 text-sm text-black/60">
                  Enter the name and phone number the barber should use for this booking.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#B8924A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+974 5500 0000"
                    className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#B8924A] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                  Styling Notes (optional)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred fade height, clipper guard, beard shape, or questions."
                  className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#B8924A] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Step 5: Confirm */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0D0D0F]">
                  Step 5: Review &amp; Confirm Booking
                </h2>
                <p className="mt-1 text-sm text-black/60">
                  We re-verify slot availability right before saving so double bookings cannot happen.
                </p>
              </div>

              <div className="divide-y divide-black/10 border border-black/10 bg-[#F7F7F5]">
                <div className="flex justify-between px-4 py-3 text-sm">
                  <span className="text-black/60">Barber</span>
                  <span className="font-semibold text-[#0D0D0F]">{selectedBarber?.fullName}</span>
                </div>
                <div className="flex justify-between px-4 py-3 text-sm">
                  <span className="text-black/60">Service</span>
                  <span className="font-semibold text-[#0D0D0F]">
                    {selectedService?.name} ·{' '}
                    <span className="font-mono tabular-nums">{selectedService?.price} QAR</span>
                  </span>
                </div>
                <div className="flex justify-between px-4 py-3 text-sm">
                  <span className="text-black/60">Date</span>
                  <span className="font-semibold text-[#0D0D0F]">
                    {formatDateDisplay(selectedDate)}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-3 text-sm">
                  <span className="text-black/60">Time</span>
                  <span className="font-mono font-semibold text-[#0D0D0F] tabular-nums">
                    {selectedTimeSlot ? formatTime12Hour(selectedTimeSlot) : 'Not selected'}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-3 text-sm">
                  <span className="text-black/60">Customer</span>
                  <span className="font-semibold text-[#0D0D0F]">
                    {customerName} · {customerPhone}
                  </span>
                </div>
                {notes && (
                  <div className="px-4 py-3 text-sm">
                    <span className="block text-black/60">Notes</span>
                    <span className="mt-1 block text-[#0D0D0F]">{notes}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmBooking()}
                className="w-full bg-[#B8924A] px-6 py-3.5 text-sm font-semibold text-[#0D0D0F] transition-colors hover:bg-[#0D0D0F] hover:text-white disabled:opacity-60"
              >
                {submitting ? 'Confirming Appointment...' : 'Confirm Appointment Request'}
              </button>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-black/10 pt-5">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => {
                setError('');
                setStep((s) => Math.max(1, s - 1));
              }}
              className="inline-flex items-center gap-1.5 border border-black/20 px-4 py-2 text-xs font-semibold text-[#0D0D0F] transition-colors hover:border-[#0D0D0F] disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Back</span>
            </button>

            {step < 5 && (
              <button
                type="button"
                disabled={
                  step === 1 && (approvedBarbers.length === 0 || barberServices.length === 0)
                }
                onClick={() => {
                  setError('');
                  if (step === 1 && (!selectedBarberId || !selectedServiceId)) {
                    setError('Select a barber and service to continue.');
                    return;
                  }
                  if (step === 2 && !selectedDate) {
                    setError('Select a date to continue.');
                    return;
                  }
                  if (step === 3 && !selectedTimeSlot) {
                    setError('Select an available time slot to continue.');
                    return;
                  }
                  if (step === 4 && (!customerName.trim() || !customerPhone.trim())) {
                    setError('Enter your full name and phone number to continue.');
                    return;
                  }
                  setStep((s) => Math.min(5, s + 1));
                }}
                className="inline-flex items-center gap-1.5 bg-[#0D0D0F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#B8924A] hover:text-[#0D0D0F] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <span>Continue</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Sticky Summary Column */}
        <aside className="lg:col-span-4">
          <div className="border border-black/10 bg-[#0D0D0F] p-6 text-white lg:sticky lg:top-24">
            <p className="text-xs font-medium text-[#D4B06A]">Appointment Summary</p>
            <h3 className="mt-1 font-display text-xl font-semibold text-white">
              {selectedBarber?.fullName || 'Select a barber'}
            </h3>
            <p className="text-xs text-white/70">
              {selectedBarber ? `${selectedBarber.gender} · ${selectedBarber.phone}` : ''}
            </p>

            <div className="mt-6 space-y-3 border-t border-white/10 pt-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-white/55">Service</span>
                <span className="font-medium text-white">
                  {selectedService?.name || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-white/55">
                  <Calendar className="h-3.5 w-3.5" /> Date
                </span>
                <span className="font-medium text-white">
                  {selectedDate ? formatDateDisplay(selectedDate) : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-white/55">
                  <Clock className="h-3.5 w-3.5" /> Time
                </span>
                <span className="font-mono text-[#D4B06A] tabular-nums">
                  {selectedTimeSlot ? formatTime12Hour(selectedTimeSlot) : 'Not picked'}
                </span>
              </div>
            </div>

            <div className="mt-6 flex items-baseline justify-between border-t border-white/15 pt-4">
              <span className="text-xs text-white/60">Total Due at Salon</span>
              <span className="font-mono text-2xl font-medium text-white tabular-nums">
                {selectedService?.price ?? 0} QAR
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
