import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Search,
  Scissors,
  CalendarPlus,
  CalendarClock,
  History,
  UserCircle,
  Upload,
  Bell,
  Star,
  X,
} from 'lucide-react';
import { useSalon } from '../../context/SalonContext';
import { Appointment, BarberProfile, Gender } from '../../types/salon';
import { compressImageFile } from '../../utils/image';
import { DashboardShell, NavItem } from '../shared/DashboardShell';
import { MediaFallback } from '../shared/MediaFallback';
import { StatusLabel } from '../shared/StatusLabel';
import { NotificationCenter } from '../shared/NotificationCenter';
import { StarRatingBadge, StarRatingInput } from '../shared/StarRating';
import { BookingWizard } from './BookingWizard';
import {
  buildServiceCatalog,
  getBarberServices,
  RATING_LABELS,
} from '../../utils/barberServices';
import {
  addDaysISO,
  BookedSlotRange,
  formatAvailableDaysSummary,
  formatDateDisplay,
  formatHoursSummary,
  formatTime12Hour,
  getSlotsWithAvailability,
  getTodayISO,
} from '../../utils/schedule';

type CustomerTab =
  | 'dashboard'
  | 'find-barber'
  | 'services'
  | 'book'
  | 'appointments'
  | 'history'
  | 'notifications'
  | 'profile';

export const CustomerPortal: React.FC = () => {
  const {
    currentUser,
    currentCustomer,
    barbers,
    schedules,
    services,
    reviews,
    bookedSlots,
    notifications,
    appointments,
    updateAppointmentStatus,
    rescheduleAppointment,
    submitReview,
    updateCustomerProfile,
    preselectedBarberId,
    preselectedServiceId,
    setPreselectedBarberId,
    setPreselectedServiceId,
  } = useSalon();

  const [activeTab, setActiveTab] = useState<CustomerTab>(
    preselectedBarberId || preselectedServiceId ? 'book' : 'dashboard'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'All' | 'Male' | 'Female'>('All');
  const [reviewsBarber, setReviewsBarber] = useState<BarberProfile | null>(null);

  // Rate & Review Modal state (completed bookings only)
  const [reviewAppt, setReviewAppt] = useState<Appointment | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Reschedule Modal state
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(addDaysISO(getTodayISO(), 1));
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleBusy, setRescheduleBusy] = useState(false);

  // Profile state
  const [fullName, setFullName] = useState(
    currentCustomer?.fullName || currentUser?.fullName || ''
  );
  const [phone, setPhone] = useState(
    currentCustomer?.phone || currentUser?.phone || ''
  );
  const [gender, setGender] = useState<Gender>(
    currentCustomer?.gender || currentUser?.gender || 'Male'
  );
  const [avatarUrl, setAvatarUrl] = useState(
    currentCustomer?.avatarUrl || currentUser?.avatarUrl || ''
  );
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!currentCustomer) return;
    setFullName(currentCustomer.fullName || '');
    setPhone(currentCustomer.phone || '');
    setGender(currentCustomer.gender || 'Male');
    setAvatarUrl(currentCustomer.avatarUrl || '');
  }, [currentCustomer?.id, currentCustomer?.updatedAt]);

  const myAppointments = useMemo(
    () =>
      currentUser
        ? appointments.filter((a) => a.customerId === currentUser.id)
        : [],
    [appointments, currentUser]
  );

  const upcomingAppointments = useMemo(
    () => myAppointments.filter((a) => a.status === 'pending' || a.status === 'approved'),
    [myAppointments]
  );

  const historyAppointments = useMemo(
    () =>
      myAppointments.filter(
        (a) =>
          a.status === 'completed' ||
          a.status === 'cancelled' ||
          a.status === 'rejected'
      ),
    [myAppointments]
  );

  const approvedBarbers = useMemo(
    () =>
      barbers.filter(
        (b) => b.approvalStatus === 'approved' && b.profileCompleted && b.isActive
      ),
    [barbers]
  );

  const serviceCatalog = useMemo(
    () => buildServiceCatalog(approvedBarbers, services),
    [approvedBarbers, services]
  );

  const filteredBarbers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedBarbers.filter((b) => {
      const offered = getBarberServices(b, services);
      const matchQ =
        !q ||
        b.fullName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        offered.some((s) => s.name.toLowerCase().includes(q));
      const matchGender = genderFilter === 'All' || b.gender === genderFilter;
      return matchQ && matchGender;
    });
  }, [approvedBarbers, services, searchQuery, genderFilter]);

  const myUnreadNotifications = useMemo(
    () =>
      notifications.filter(
        (n) => currentUser && n.recipientId === currentUser.id && !n.isRead
      ).length,
    [notifications, currentUser]
  );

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

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleAppt || !rescheduleDate) return [];
    const sched = schedules[rescheduleAppt.barberId];
    return getSlotsWithAvailability(
      sched,
      rescheduleDate,
      liveSlotLocks,
      rescheduleAppt.serviceDuration,
      { excludeAppointmentId: rescheduleAppt.id }
    );
  }, [rescheduleAppt, rescheduleDate, schedules, liveSlotLocks]);

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'find-barber', label: 'Find a Barber', icon: Search },
    { id: 'services', label: 'Our Services', icon: Scissors },
    { id: 'book', label: 'Book Appointment', icon: CalendarPlus },
    {
      id: 'appointments',
      label: 'My Appointments',
      icon: CalendarClock,
      badgeCount: upcomingAppointments.length,
    },
    { id: 'history', label: 'Booking History', icon: History },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badgeCount: myUnreadNotifications,
    },
    { id: 'profile', label: 'My Profile', icon: UserCircle },
  ];

  const handleBookNow = (barberId?: string, serviceId?: string) => {
    if (barberId) setPreselectedBarberId(barberId);
    if (serviceId) setPreselectedServiceId(serviceId);
    setActiveTab('book');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 420, 0.65);
      setAvatarUrl(compressed);
    } catch {
      // ignore invalid image
    }
  };

  const titles: Record<CustomerTab, { title: string; sub: string }> = {
    dashboard: {
      title: `Welcome, ${(currentCustomer?.fullName || currentUser?.fullName || 'Guest').split(' ')[0]}`,
      sub: 'Overview of your upcoming visits at STYLE ZONE SALOON.',
    },
    'find-barber': {
      title: 'Find a Barber',
      sub: 'Public view: barber name, gender, phone, QAR fee, work photos & availability.',
    },
    services: {
      title: 'Our Services',
      sub: 'Prices shown in Qatari Riyal (QAR).',
    },
    book: {
      title: 'Book Appointment',
      sub: 'Select barber, date, open time slot, and service.',
    },
    appointments: {
      title: 'My Appointments',
      sub: 'Your own active bookings only.',
    },
    history: {
      title: 'Booking History',
      sub: 'Completed, cancelled, and rejected appointments. Rate completed visits.',
    },
    notifications: {
      title: 'Notifications',
      sub: 'Booking confirmations, approvals, cancellations, and reschedule alerts.',
    },
    profile: {
      title: 'My Profile',
      sub: 'Update your name, phone number, and gender.',
    },
  };

  if (!currentUser) return null;

  return (
    <DashboardShell
      portalLabel="Customer Portal"
      userName={currentCustomer?.fullName || currentUser.fullName}
      userEmail={currentUser.phone || currentUser.email}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as CustomerTab)}
      pageTitle={titles[activeTab].title}
      pageSubtitle={titles[activeTab].sub}
      headerAction={
        activeTab !== 'book' ? (
          <button
            onClick={() => handleBookNow()}
            className="bg-[#061C5C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#F5C518] hover:text-[#061C5C] whitespace-nowrap"
          >
            Book Appointment
          </button>
        ) : undefined
      }
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: 'Upcoming Bookings', value: upcomingAppointments.length },
              {
                label: 'Completed Visits',
                value: myAppointments.filter((a) => a.status === 'completed').length,
              },
              { label: 'Available Barbers', value: approvedBarbers.length },
            ].map((kpi) => (
              <div key={kpi.label} className="border border-black/10 bg-white p-5">
                <p className="text-xs text-black/55">{kpi.label}</p>
                <p className="mt-2 font-mono text-3xl font-medium text-[#061C5C] tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="border border-black/10 bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-black/10 pb-3">
                <h2 className="font-display text-xl font-semibold text-[#0D0D0F]">
                  Upcoming Appointments
                </h2>
                <button
                  onClick={() => setActiveTab('appointments')}
                  className="text-xs font-semibold text-[#061C5C]"
                >
                  View all
                </button>
              </div>
              {upcomingAppointments.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-black/60">No upcoming bookings yet.</p>
                  <button
                    onClick={() => setActiveTab('book')}
                    className="mt-4 bg-[#061C5C] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
                  >
                    Book Your Visit
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-black/10">
                  {upcomingAppointments.slice(0, 4).map((appt) => (
                    <div
                      key={appt.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0D0D0F]">
                          {appt.serviceName} with {appt.barberName}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-black/60 tabular-nums">
                          {appt.id} · {formatDateDisplay(appt.date)} at{' '}
                          {formatTime12Hour(appt.timeSlot)} · {appt.servicePrice} QAR
                        </p>
                      </div>
                      <StatusLabel status={appt.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-black/10 bg-[#061C5C] p-6 text-white lg:col-span-5">
              <h2 className="font-display text-xl font-semibold text-white">
                Book your next cut
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                Pick a barber, date, time, and service in QAR. Your booking is saved privately for you and the Admin.
              </p>
              <div className="mt-6 space-y-2.5">
                <button
                  onClick={() => setActiveTab('book')}
                  className="w-full bg-[#F5C518] px-4 py-3 text-xs font-bold text-[#061C5C] hover:bg-white"
                >
                  Book Appointment Now
                </button>
                <button
                  onClick={() => setActiveTab('find-barber')}
                  className="w-full border border-white/30 px-4 py-3 text-xs font-semibold text-white hover:border-[#F5C518]"
                >
                  Find a Barber
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Find a Barber — STRICT PUBLIC FIELDS ONLY */}
      {activeTab === 'find-barber' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search barber name or skill..."
                className="w-full border border-black/20 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div className="flex gap-1.5">
              {(['All', 'Male', 'Female'] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setGenderFilter(g)}
                  className={`px-3.5 py-2 text-xs font-semibold ${
                    genderFilter === g
                      ? 'bg-[#061C5C] text-white'
                      : 'border border-black/15 bg-white text-black/70'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {filteredBarbers.length === 0 ? (
            <div className="border border-dashed border-black/20 bg-[#F7F7F5] px-6 py-12 text-center">
              <Scissors className="mx-auto h-7 w-7 text-black/30" />
              <p className="mt-3 font-display text-lg font-semibold text-[#0D0D0F]">
                {approvedBarbers.length === 0
                  ? 'No approved barbers available yet'
                  : 'No barbers match your search or filter'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-black/60">
                {approvedBarbers.length === 0
                  ? 'New barber profiles stay hidden until the Admin approves them under Admin Console → Manage Barbers. Once approved, they appear here automatically.'
                  : 'Try clearing your search or switching the gender filter to All.'}
              </p>
              {approvedBarbers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setGenderFilter('All');
                  }}
                  className="mt-4 border border-black/20 bg-white px-4 py-2 text-xs font-semibold text-[#0D0D0F] hover:border-[#061C5C]"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredBarbers.map((barber) => {
                const sched = schedules[barber.id];
                return (
                  <div
                    key={barber.id}
                    className="flex flex-col border border-black/10 bg-white"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#0D0D0F]">
                      <MediaFallback
                        src={barber.avatarUrl}
                        alt={barber.fullName}
                        label={barber.fullName}
                        variant="barber"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-xl font-semibold text-[#0D0D0F]">
                          {barber.fullName}
                        </h3>
                        <span className="font-mono text-sm font-semibold text-[#061C5C] tabular-nums">
                          {barber.rateQar} QAR
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-black/70">
                        Gender: <strong>{barber.gender}</strong> · Phone:{' '}
                        <span className="font-mono tabular-nums">{barber.phone}</span>
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <StarRatingBadge
                          rating={barber.rating}
                          count={barber.reviewCount}
                          size="xs"
                        />
                        <button
                          type="button"
                          onClick={() => setReviewsBarber(barber)}
                          className="text-[11px] font-semibold text-[#061C5C] hover:underline cursor-pointer"
                        >
                          Reviews ({barber.reviewCount})
                        </button>
                      </div>

                      {barber.portfolioImages?.length > 0 && (
                        <div className="mt-3 flex gap-2">
                          {barber.portfolioImages.slice(0, 3).map((img, i) => (
                            <div key={i} className="h-12 w-12 overflow-hidden border border-black/10">
                              <img
                                src={img}
                                alt={`Work sample ${i + 1}`}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {(() => {
                        const offered = getBarberServices(barber, services);
                        if (offered.length === 0) return null;
                        return (
                          <div className="mt-3 space-y-1 border-t border-black/10 pt-3">
                            <p className="text-[11px] font-semibold text-black/55">
                              Services &amp; Price (QAR)
                            </p>
                            {offered.slice(0, 4).map((svc) => (
                              <div
                                key={svc.id}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="truncate text-[#0D0D0F]">{svc.name}</span>
                                <span className="shrink-0 font-mono font-semibold text-[#061C5C] tabular-nums">
                                  {svc.price} QAR
                                </span>
                              </div>
                            ))}
                            {offered.length > 4 && (
                              <p className="text-[11px] text-black/45">
                                +{offered.length - 4} more services when booking
                              </p>
                            )}
                          </div>
                        );
                      })()}

                      <div className="mt-4 flex-1 border-t border-black/10 pt-3 text-xs text-black/60">
                        <p>
                          Available:{' '}
                          <span className="font-medium text-[#0D0D0F]">
                            {formatAvailableDaysSummary(sched)}
                          </span>
                        </p>
                        <p className="mt-1 font-mono tabular-nums">
                          Hours: <span className="text-[#0D0D0F]">{formatHoursSummary(sched)}</span>
                        </p>
                      </div>
                      <button
                        onClick={() => handleBookNow(barber.id)}
                        className="mt-4 w-full bg-[#061C5C] py-2.5 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
                      >
                        Book Now
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Services */}
      {activeTab === 'services' &&
        (serviceCatalog.length === 0 ? (
          <div className="border border-dashed border-black/20 bg-[#F7F7F5] px-6 py-12 text-center">
            <Scissors className="mx-auto h-7 w-7 text-black/30" />
            <p className="mt-3 font-display text-lg font-semibold text-[#0D0D0F]">
              No services published yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-black/60">
              Barbers can add their services and QAR prices under Barber Portal → My Profile.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {serviceCatalog.map((entry) => {
              const priceLabel =
                entry.minPrice === entry.maxPrice
                  ? `${entry.minPrice} QAR`
                  : `${entry.minPrice}–${entry.maxPrice} QAR`;
              return (
                <div key={entry.key} className="flex flex-col border border-black/10 bg-white">
                  {entry.imageUrl && (
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#0D0D0F]">
                      <MediaFallback
                        src={entry.imageUrl}
                        alt={entry.name}
                        label={entry.name}
                        variant="service"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-xl font-semibold text-[#0D0D0F]">
                        {entry.name}
                      </h3>
                      <span className="shrink-0 font-mono text-base font-semibold text-[#061C5C] tabular-nums">
                        {priceLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-black/55">
                      {entry.category} ·{' '}
                      <span className="font-mono tabular-nums">{entry.durationMinutes} min</span>
                    </p>
                    <p className="mt-2 text-xs text-black/70">{entry.description}</p>
                    {entry.providers.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-black/10 pt-3">
                        <p className="text-[11px] font-semibold text-black/55">
                          Available Barbers &amp; Pay (QAR)
                        </p>
                        {entry.providers.map((p) => (
                          <div
                            key={`${entry.key}-${p.barberId}`}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate font-medium text-[#0D0D0F]">
                              {p.barberName}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleBookNow(p.barberId, p.serviceId)}
                              className="shrink-0 font-mono font-semibold text-[#061C5C] underline-offset-2 hover:underline tabular-nums"
                            >
                              {p.price} QAR · Book
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      onClick={() => handleBookNow(entry.primaryBarberId, entry.serviceId)}
                      className="mt-4 w-full bg-[#061C5C] py-2.5 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
                    >
                      Book {entry.name}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {activeTab === 'book' && (
        <BookingWizard
          initialBarberId={preselectedBarberId}
          initialServiceId={preselectedServiceId}
          onComplete={() => setActiveTab('appointments')}
        />
      )}

      {activeTab === 'appointments' && (
        <div className="border border-black/10 bg-white">
          {upcomingAppointments.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-black/60">No active appointments found.</p>
              <button
                onClick={() => setActiveTab('book')}
                className="mt-4 bg-[#061C5C] px-5 py-2.5 text-xs font-semibold text-white"
              >
                Book an Appointment
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                  <tr>
                    <th className="px-5 py-3">Booking ID</th>
                    <th className="px-5 py-3">Barber</th>
                    <th className="px-5 py-3">Service</th>
                    <th className="px-5 py-3">Date &amp; Time</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {upcomingAppointments.map((appt) => (
                    <tr key={appt.id}>
                      <td className="px-5 py-4 font-mono text-xs tabular-nums">{appt.id}</td>
                      <td className="px-5 py-4 font-medium">{appt.barberName}</td>
                      <td className="px-5 py-4">
                        {appt.serviceName}{' '}
                        <span className="font-mono text-xs text-black/55 tabular-nums">
                          ({appt.servicePrice} QAR)
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs tabular-nums">
                        {formatDateDisplay(appt.date)} · {formatTime12Hour(appt.timeSlot)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusLabel status={appt.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleAppt(appt);
                              setRescheduleDate(appt.date);
                              setRescheduleTime('');
                            }}
                            className="border border-[#061C5C]/30 px-3 py-1.5 text-xs font-medium text-[#061C5C] hover:border-[#061C5C]"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => updateAppointmentStatus(appt.id, 'cancelled')}
                            className="border border-black/20 px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:border-[#991B1B]"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="border border-black/10 bg-white overflow-x-auto">
          {historyAppointments.length === 0 ? (
            <p className="p-10 text-center text-sm text-black/60">
              No past appointments yet.
            </p>
          ) : (
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                <tr>
                  <th className="px-5 py-3">Booking ID</th>
                  <th className="px-5 py-3">Barber</th>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {historyAppointments.map((appt) => {
                  const existingReview = reviews.find(
                    (r) => r.appointmentId === appt.id
                  );
                  return (
                    <tr key={appt.id}>
                      <td className="px-5 py-4 font-mono text-xs tabular-nums">{appt.id}</td>
                      <td className="px-5 py-4 font-medium">{appt.barberName}</td>
                      <td className="px-5 py-4">
                        {appt.serviceName} ({appt.servicePrice} QAR)
                      </td>
                      <td className="px-5 py-4 font-mono text-xs tabular-nums">
                        {formatDateDisplay(appt.date)} · {formatTime12Hour(appt.timeSlot)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusLabel status={appt.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        {appt.status === 'completed' ? (
                          existingReview ? (
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#061C5C]">
                              <Star className="h-3.5 w-3.5 fill-[#F5C518] text-[#F5C518]" />
                              {existingReview.rating}.0 Rated
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewAppt(appt);
                                setReviewRating(5);
                                setReviewComment('');
                              }}
                              className="inline-flex items-center gap-1 bg-[#F5C518] px-3 py-1.5 text-xs font-bold text-[#061C5C] hover:bg-[#061C5C] hover:text-white cursor-pointer"
                            >
                              <Star className="h-3.5 w-3.5" />
                              Rate &amp; Review
                            </button>
                          )
                        ) : (
                          <span className="text-xs text-black/35">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationCenter
          title="My Notifications"
          subtitle="Live booking confirmations, barber approvals, cancellations, and reschedule updates."
          items={notifications.filter((n) => n.recipientId === currentUser.id)}
        />
      )}

      {activeTab === 'profile' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (savingProfile) return;
            setSavingProfile(true);
            await updateCustomerProfile({
              fullName,
              phone,
              gender,
              avatarUrl: avatarUrl || undefined,
            });
            setSavingProfile(false);
          }}
          className="max-w-xl space-y-5 border border-black/10 bg-white p-6 sm:p-8"
        >
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden border border-black/15">
              <MediaFallback
                src={avatarUrl}
                alt={fullName}
                label={fullName}
                variant="customer"
                compact
                className="h-full w-full object-cover"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 border border-black/20 px-3.5 py-2 text-xs font-semibold hover:border-[#061C5C]">
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Photo</span>
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full border border-black/20 bg-white px-3 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="bg-[#061C5C] px-6 py-3 text-sm font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C] disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}

      {/* Barber Reviews Modal */}
      {reviewsBarber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto border border-black/15 bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setReviewsBarber(null)}
              aria-label="Close reviews"
              className="absolute right-4 top-4 p-1 text-black/60 hover:text-black cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="font-display text-2xl font-semibold text-[#0D0D0F]">
              {reviewsBarber.fullName} — Reviews
            </h3>
            <div className="mt-1.5">
              <StarRatingBadge
                rating={reviewsBarber.rating}
                count={reviewsBarber.reviewCount}
                size="md"
              />
            </div>
            <div className="mt-5 space-y-3">
              {reviews.filter((r) => r.barberId === reviewsBarber.id).length === 0 ? (
                <div className="border border-dashed border-black/15 bg-[#F7F7F5] p-6 text-center text-xs text-black/60">
                  No customer reviews yet. Only completed bookings can be reviewed.
                </div>
              ) : (
                reviews
                  .filter((r) => r.barberId === reviewsBarber.id)
                  .map((rev) => (
                    <div
                      key={rev.id}
                      className="border border-black/10 bg-[#F7F7F5] p-4 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0D0D0F]">
                          {rev.customerName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#061C5C]">
                          <Star className="h-3.5 w-3.5 fill-[#F5C518] text-[#F5C518]" />
                          {rev.rating}.0 · {RATING_LABELS[rev.rating] || ''}
                        </span>
                      </div>
                      <p className="text-[11px] text-black/50">
                        {rev.serviceName} · {new Date(rev.createdAt).toLocaleDateString()}
                      </p>
                      {rev.comment && (
                        <p className="text-black/80 leading-relaxed pt-1">{rev.comment}</p>
                      )}
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Verified Rate & Review Modal (Completed Bookings Only) */}
      {reviewAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingReview(true);
              const res = await submitReview({
                appointmentId: reviewAppt.id,
                rating: reviewRating,
                comment: reviewComment,
              });
              setSubmittingReview(false);
              if (res.ok) setReviewAppt(null);
            }}
            className="relative w-full max-w-md border border-black/15 bg-white p-6 shadow-2xl space-y-4"
          >
            <button
              type="button"
              onClick={() => setReviewAppt(null)}
              aria-label="Close review modal"
              className="absolute right-4 top-4 p-1 text-black/60 hover:text-black cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#0D0D0F]">
                Rate {reviewAppt.barberName}
              </h3>
              <p className="text-xs text-black/60 mt-1">
                {reviewAppt.serviceName} · {formatDateDisplay(reviewAppt.date)} ({reviewAppt.id})
              </p>
            </div>
            <StarRatingInput value={reviewRating} onChange={setReviewRating} />
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0D0D0F]">
                Write your review (optional)
              </label>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your experience with the haircut, service, and punctuality..."
                className="w-full border border-black/20 p-3 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewAppt(null)}
                className="border border-black/20 px-4 py-2 text-xs font-semibold text-[#0D0D0F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="bg-[#061C5C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C] disabled:opacity-60"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reschedule Appointment Modal */}
      {rescheduleAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto border border-black/15 bg-white p-6 shadow-2xl space-y-4">
            <button
              type="button"
              onClick={() => setRescheduleAppt(null)}
              aria-label="Close reschedule modal"
              className="absolute right-4 top-4 p-1 text-black/60 hover:text-black cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#0D0D0F]">
                Reschedule Booking
              </h3>
              <p className="text-xs text-black/60 mt-1">
                {rescheduleAppt.barberName} · {rescheduleAppt.serviceName} ({rescheduleAppt.serviceDuration} min)
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0D0D0F]">
                Select New Date
              </label>
              <input
                type="date"
                min={getTodayISO()}
                value={rescheduleDate}
                onChange={(e) => {
                  setRescheduleDate(e.target.value);
                  setRescheduleTime('');
                }}
                className="w-full max-w-xs border border-black/20 px-3 py-2 font-mono text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0D0D0F]">
                Choose Open Time Slot
              </label>
              {rescheduleSlots.length === 0 ? (
                <p className="text-xs text-black/55 border border-dashed border-black/15 bg-[#F7F7F5] p-4">
                  No time slots available on this date. Try another day.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {rescheduleSlots.map((slot) => {
                    const booked = slot.status === 'booked';
                    const active = !booked && rescheduleTime === slot.start;
                    return (
                      <button
                        key={slot.start}
                        type="button"
                        disabled={booked}
                        onClick={() => setRescheduleTime(slot.start)}
                        className={`border px-2 py-2 text-center font-mono text-xs transition-colors ${
                          booked
                            ? 'cursor-not-allowed border-black/10 bg-[#F3F3EF] text-black/35 line-through'
                            : active
                            ? 'border-[#061C5C] bg-[#061C5C] text-[#F5C518]'
                            : 'border-black/15 bg-white hover:border-[#061C5C]'
                        }`}
                      >
                        {slot.label}
                        {booked && <span className="block text-[9px] text-[#991B1B]">Booked</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                className="border border-black/20 px-4 py-2 text-xs font-semibold text-[#0D0D0F]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rescheduleTime || rescheduleBusy}
                onClick={async () => {
                  if (!rescheduleTime) return;
                  setRescheduleBusy(true);
                  const res = await rescheduleAppointment(
                    rescheduleAppt.id,
                    rescheduleDate,
                    rescheduleTime
                  );
                  setRescheduleBusy(false);
                  if (res.ok) setRescheduleAppt(null);
                }}
                className="bg-[#061C5C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C] disabled:opacity-50"
              >
                {rescheduleBusy ? 'Updating...' : 'Confirm Reschedule'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};
