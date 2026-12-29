import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  UserCircle,
  CalendarCog,
  ClipboardList,
  History,
  Settings,
  Upload,
  Lock,
  Trash2,
  Scissors,
  Bell,
} from 'lucide-react';
import { NATIONALITIES } from '../../data/seedData';
import { useSalon } from '../../context/SalonContext';
import { BarberServiceItem, DAY_KEYS, DAY_SHORT_LABELS, DayKey, Gender } from '../../types/salon';
import {
  getBarberRatingStats,
  getInitialServiceMenuForForm,
  RATING_LABELS,
} from '../../utils/barberServices';
import { compressImageFile } from '../../utils/image';
import { DashboardShell, NavItem } from '../shared/DashboardShell';
import { MediaFallback } from '../shared/MediaFallback';
import { StatusLabel } from '../shared/StatusLabel';
import { StarRatingBadge } from '../shared/StarRating';
import { NotificationCenter } from '../shared/NotificationCenter';
import { BarberServicesManager } from './BarberServicesManager';
import { ScheduleManager } from './ScheduleManager';
import { ServiceMenuEditor } from './ServiceMenuEditor';
import {
  formatDateDisplay,
  formatTime12Hour,
  getTodayISO,
} from '../../utils/schedule';

type BarberTab =
  | 'dashboard'
  | 'my-services'
  | 'profile'
  | 'schedule'
  | 'appointments'
  | 'notifications'
  | 'history'
  | 'settings';

export const BarberPortal: React.FC = () => {
  const {
    currentUser,
    currentBarber,
    appointments,
    schedules,
    reviews,
    notifications,
    saveBarberProfile,
    saveBarberSchedule,
    updateAppointmentStatus,
  } = useSalon();

  const [activeTab, setActiveTab] = useState<BarberTab>('dashboard');
  const [apptFilter, setApptFilter] = useState<'all' | 'pending' | 'approved'>('all');

  // Full editable barber profile fields
  const [fullName, setFullName] = useState(currentBarber?.fullName || '');
  const [phone, setPhone] = useState(currentBarber?.phone || '');
  const [gender, setGender] = useState<Gender>(currentBarber?.gender || 'Male');
  const [qid, setQid] = useState(currentBarber?.qid || '');
  const [dateOfBirth, setDateOfBirth] = useState(currentBarber?.dateOfBirth || '');
  const [nationality, setNationality] = useState(currentBarber?.nationality || 'Bangladeshi');
  const [rateQar, setRateQar] = useState(String(currentBarber?.rateQar ?? 45));
  const [bio, setBio] = useState(currentBarber?.bio || '');
  const [yearsExperience, setYearsExperience] = useState(
    String(currentBarber?.yearsExperience ?? 1)
  );
  const [position, setPosition] = useState(currentBarber?.position || '');
  const [serviceMenu, setServiceMenu] = useState<BarberServiceItem[]>(() =>
    getInitialServiceMenuForForm(currentBarber)
  );
  const [workingDays, setWorkingDays] = useState<DayKey[]>(
    currentBarber?.workingDays || []
  );
  const [avatarUrl, setAvatarUrl] = useState(currentBarber?.avatarUrl || '');
  const [portfolioImages, setPortfolioImages] = useState<string[]>(
    currentBarber?.portfolioImages || []
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Sync form fields whenever Firestore barber profile loads or updates
  useEffect(() => {
    if (!currentBarber) return;
    setFullName(currentBarber.fullName || '');
    setPhone(currentBarber.phone || '');
    setGender(currentBarber.gender || 'Male');
    setQid(currentBarber.qid || '');
    setDateOfBirth(currentBarber.dateOfBirth || '');
    setNationality(currentBarber.nationality || 'Bangladeshi');
    setRateQar(String(currentBarber.rateQar ?? 45));
    setBio(currentBarber.bio || '');
    setYearsExperience(String(currentBarber.yearsExperience ?? 1));
    setPosition(currentBarber.position || '');
    setServiceMenu(getInitialServiceMenuForForm(currentBarber));
    setWorkingDays(currentBarber.workingDays || []);
    setAvatarUrl(currentBarber.avatarUrl || '');
    setPortfolioImages(currentBarber.portfolioImages || []);
  }, [currentBarber?.id, currentBarber?.updatedAt, currentBarber?.qid, currentBarber?.dateOfBirth, currentBarber?.nationality]);

  const myAppointments = useMemo(
    () =>
      currentBarber
        ? appointments.filter((a) => a.barberId === currentBarber.id)
        : [],
    [appointments, currentBarber]
  );

  const todayISO = getTodayISO();
  const todaysAppointments = myAppointments.filter(
    (a) => a.date === todayISO && a.status !== 'cancelled' && a.status !== 'rejected'
  );
  const upcomingAppointments = myAppointments.filter(
    (a) => a.date >= todayISO && (a.status === 'pending' || a.status === 'approved')
  );
  const pendingAppointments = myAppointments.filter((a) => a.status === 'pending');
  const completedAppointments = myAppointments.filter((a) => a.status === 'completed');
  const activeAppointments = myAppointments.filter(
    (a) => a.status === 'pending' || a.status === 'approved'
  );
  const historyAppointments = myAppointments.filter(
    (a) =>
      a.status === 'completed' ||
      a.status === 'rejected' ||
      a.status === 'cancelled'
  );

  const filteredActive = activeAppointments.filter((a) =>
    apptFilter === 'all' ? true : a.status === apptFilter
  );

  const myNotifications = useMemo(
    () =>
      currentUser
        ? notifications.filter((n) => n.recipientId === currentUser.id)
        : [],
    [notifications, currentUser]
  );
  const unreadNotifCount = myNotifications.filter((n) => !n.isRead).length;

  const myReviews = useMemo(
    () =>
      currentBarber
        ? reviews
            .filter((r) => r.barberId === currentBarber.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [reviews, currentBarber]
  );
  const myRatingStats = useMemo(
    () =>
      currentBarber
        ? getBarberRatingStats(currentBarber.id, reviews)
        : { average: 0, count: 0 },
    [currentBarber, reviews]
  );

  if (!currentUser || !currentBarber) return null;

  const barberSchedule = schedules[currentBarber.id];

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'my-services', label: 'My Services', icon: Scissors },
    { id: 'profile', label: 'My Profile', icon: UserCircle },
    { id: 'schedule', label: 'My Schedule', icon: CalendarCog },
    {
      id: 'appointments',
      label: 'Appointments',
      icon: ClipboardList,
      badgeCount: pendingAppointments.length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badgeCount: unreadNotifCount,
    },
    { id: 'history', label: 'Booking History', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const toggleDay = (day: DayKey) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 0.6);
      setAvatarUrl(compressed);
    } catch {
      // ignore invalid image
    }
  };

  const handlePortfolioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    for (const file of files) {
      try {
        const compressed = await compressImageFile(file, 320, 0.52);
        if (compressed.length <= 120000) {
          setPortfolioImages((prev) => [...prev.slice(0, 5), compressed]);
        }
      } catch {
        // ignore invalid image
      }
    }
  };

  const titles: Record<BarberTab, { title: string; sub: string }> = {
    dashboard: {
      title: `Welcome, ${currentBarber.fullName}`,
      sub: 'Daily overview of your chair requests, ratings, and availability.',
    },
    'my-services': {
      title: 'My Services',
      sub: 'Add, edit, price (QAR), pause, or delete the services customers can book.',
    },
    profile: {
      title: 'My Profile & Private Details',
      sub: 'Update your QID, DOB, nationality, QAR fee, photo & work portfolio.',
    },
    schedule: {
      title: 'My Schedule',
      sub: 'Control when you are available or UNAVAILABLE.',
    },
    appointments: {
      title: 'My Appointments',
      sub: 'Approve, reject, cancel, or complete bookings assigned to you only.',
    },
    notifications: {
      title: 'Notifications',
      sub: 'Live alerts for new bookings, cancellations, and reschedules.',
    },
    history: {
      title: 'Booking History',
      sub: 'Your past completed, rejected, and cancelled bookings.',
    },
    settings: {
      title: 'Settings',
      sub: 'Appointment buffer and alert preferences.',
    },
  };

  return (
    <DashboardShell
      portalLabel="Barber Portal"
      userName={currentBarber.fullName}
      userEmail={currentBarber.phone || currentBarber.email}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as BarberTab)}
      pageTitle={titles[activeTab].title}
      pageSubtitle={titles[activeTab].sub}
      headerAction={
        activeTab !== 'schedule' ? (
          <button
            onClick={() => setActiveTab('schedule')}
            className="bg-[#061C5C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C] whitespace-nowrap"
          >
            Edit Schedule
          </button>
        ) : undefined
      }
    >
      {currentBarber.approvalStatus !== 'approved' && (
        <div className="mb-6 border border-[#F5C518] bg-[#F8F4EB] px-5 py-3.5 text-sm text-[#0D0D0F]">
          <span className="font-semibold">
            Approval Status: {currentBarber.approvalStatus === 'pending' ? 'Pending Admin Approval' : 'Rejected'}
          </span>{' '}
          — Your profile is saved privately. It will automatically appear in the Customer Portal &amp; Homepage once the Admin opens <strong>Manage Barbers</strong> and clicks <strong>Approve</strong>.
        </div>
      )}

      {/* Dashboard */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Total Appointments', value: myAppointments.length },
              { label: "Today's Appointments", value: todaysAppointments.length },
              { label: 'Upcoming', value: upcomingAppointments.length },
              { label: 'Completed', value: completedAppointments.length },
              { label: 'Pending Bookings', value: pendingAppointments.length },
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
            <div className="border border-black/10 bg-[#061C5C] p-6 text-white lg:col-span-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden border border-[#F5C518]">
                  <MediaFallback
                    src={currentBarber.avatarUrl}
                    alt={currentBarber.fullName}
                    label={currentBarber.fullName}
                    variant="barber"
                    compact
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-xl font-semibold text-white">
                    {currentBarber.fullName}
                  </h2>
                  <p className="font-mono text-xs font-semibold text-[#F5C518] tabular-nums">
                    Rate: {currentBarber.rateQar} QAR
                  </p>
                  <p className="truncate text-[11px] text-white/70">
                    {currentBarber.gender} · {currentBarber.phone}
                  </p>
                  <div className="mt-1">
                    <StarRatingBadge
                      rating={myRatingStats.average}
                      count={myRatingStats.count}
                      size="xs"
                      light
                    />
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-1 border-t border-white/15 pt-3 text-xs text-white/75">
                <p>QID (Private): <span className="font-mono text-white">{currentBarber.qid || 'Not set'}</span></p>
                <p>Nationality (Private): <span className="text-white">{currentBarber.nationality || 'Not set'}</span></p>
                <p>Work Photos: <span className="font-mono text-white tabular-nums">{currentBarber.portfolioImages?.length || 0}</span></p>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button
                  onClick={() => setActiveTab('profile')}
                  className="border border-white/30 py-2 text-xs font-semibold text-white hover:border-[#F5C518]"
                >
                  Update Profile
                </button>
                <button
                  onClick={() => setActiveTab('schedule')}
                  className="bg-[#F5C518] py-2 text-xs font-bold text-[#061C5C]"
                >
                  My Schedule
                </button>
              </div>
            </div>

            <div className="border border-black/10 bg-white p-6 lg:col-span-8">
              <div className="flex items-center justify-between border-b border-black/10 pb-3">
                <h2 className="font-display text-xl font-semibold text-[#0D0D0F]">
                  Pending Booking Requests
                </h2>
                <button
                  onClick={() => setActiveTab('appointments')}
                  className="text-xs font-semibold text-[#061C5C]"
                >
                  View all
                </button>
              </div>
              {pendingAppointments.length === 0 ? (
                <p className="py-10 text-center text-sm text-black/55">
                  No pending requests right now.
                </p>
              ) : (
                <div className="divide-y divide-black/10">
                  {pendingAppointments.map((appt) => (
                    <div
                      key={appt.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0D0D0F]">
                          {appt.customerName} · {appt.serviceName} ({appt.servicePrice} QAR)
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-black/60 tabular-nums">
                          {appt.id} · {formatDateDisplay(appt.date)} at{' '}
                          {formatTime12Hour(appt.timeSlot)} · {appt.customerPhone}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => updateAppointmentStatus(appt.id, 'approved')}
                          className="bg-[#061C5C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => updateAppointmentStatus(appt.id, 'rejected')}
                          className="border border-black/20 px-3.5 py-1.5 text-xs font-semibold text-[#991B1B]"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Real Customer Reviews */}
          <div className="border border-black/10 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
              <h2 className="font-display text-xl font-semibold text-[#0D0D0F]">
                Customer Reviews ({myRatingStats.count})
              </h2>
              <StarRatingBadge
                rating={myRatingStats.average}
                count={myRatingStats.count}
                size="sm"
              />
            </div>
            {myReviews.length === 0 ? (
              <p className="py-8 text-center text-sm text-black/55">
                No customer reviews yet. Customers can rate you after a booking is marked completed.
              </p>
            ) : (
              <div className="divide-y divide-black/10">
                {myReviews.slice(0, 6).map((rev) => (
                  <div key={rev.id} className="py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#0D0D0F]">
                          {rev.customerName}
                        </span>
                        <span className="text-xs text-black/50">· {rev.serviceName}</span>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#061C5C] tabular-nums">
                        {rev.rating}.0 ★ — {RATING_LABELS[rev.rating] || ''}
                      </span>
                    </div>
                    {rev.comment && (
                      <p className="mt-1.5 text-sm text-black/75 leading-relaxed">
                        {rev.comment}
                      </p>
                    )}
                    <p className="mt-1 font-mono text-[11px] text-black/45 tabular-nums">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'my-services' && <BarberServicesManager barber={currentBarber} />}

      {/* Full Editable Profile */}
      {activeTab === 'profile' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (savingProfile) return;
            setSavingProfile(true);
            await saveBarberProfile({
              fullName,
              phone,
              gender,
              qid,
              dateOfBirth,
              nationality,
              rateQar: Number(rateQar) || 0,
              avatarUrl: avatarUrl || undefined,
              portfolioImages,
              bio,
              yearsExperience: Number(yearsExperience) || 0,
              skills: serviceMenu.map((s) => s.name),
              serviceMenu,
              position,
              workingDays,
            });
            setSavingProfile(false);
          }}
          className="max-w-3xl space-y-6 border border-black/10 bg-white p-6 sm:p-8"
        >
          <div className="flex items-center gap-2 border border-[#061C5C]/20 bg-[#F7F7F5] px-4 py-3 text-xs text-[#061C5C]">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              <strong>Privacy guarantee:</strong> Your QID, Date of Birth, Nationality &amp; Gmail are visible ONLY to Admin. Customers only see your Name, Gender, Phone, QAR Charge Fee, Work Photos, and Availability.
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden border border-black/15">
              <MediaFallback
                src={avatarUrl}
                alt={fullName}
                label={fullName}
                variant="barber"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="space-y-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 border border-black/20 px-3.5 py-2 text-xs font-semibold hover:border-[#061C5C]">
                <Upload className="h-3.5 w-3.5" />
                <span>Change Profile Picture</span>
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
              <p className="font-mono text-xs text-black/55">
                {currentBarber.email.endsWith('@phone.stylezonesaloon.com')
                  ? currentBarber.phone || 'Phone Account'
                  : currentBarber.email}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone Number * (Public)</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Gender (Public)</label>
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
            <div>
              <label className="mb-1 block text-xs font-medium">Charge Fee (QAR / Riyal) *</label>
              <input
                type="number"
                min={0}
                required
                value={rateQar}
                onChange={(e) => setRateQar(e.target.value)}
                className="w-full border border-black/20 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Experience (Years)</label>
              <input
                type="number"
                min={0}
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                className="w-full border border-black/20 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#061C5C] focus:outline-none"
              />
            </div>
          </div>

          {/* Private Admin-only fields */}
          <div className="grid gap-4 border border-black/15 bg-[#F7F7F5] p-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#061C5C]">
                Qatar ID / QID * (Private)
              </label>
              <input
                type="text"
                required
                value={qid}
                onChange={(e) => setQid(e.target.value)}
                className="w-full border border-black/20 bg-white px-3 py-2 font-mono text-sm tabular-nums focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#061C5C]">
                Date of Birth (Private)
              </label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full border border-black/20 bg-white px-3 py-2 font-mono text-xs focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#061C5C]">
                Nationality (Private)
              </label>
              <select
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                className="w-full border border-black/20 bg-white px-3 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
              >
                {NATIONALITIES.map((nat) => (
                  <option key={nat} value={nat}>
                    {nat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Work Portfolio Pictures */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium">
                Sample Work Pictures (shown to customers)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 border border-black/20 px-3 py-1.5 text-xs font-semibold hover:border-[#061C5C]">
                <Upload className="h-3.5 w-3.5" />
                <span>Add Work Photos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePortfolioUpload}
                  className="hidden"
                />
              </label>
            </div>
            {portfolioImages.length === 0 ? (
              <p className="border border-dashed border-black/20 py-6 text-center text-xs text-black/50">
                No work pictures uploaded yet.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {portfolioImages.map((img, i) => (
                  <div key={i} className="relative aspect-square overflow-hidden border border-black/15">
                    <img
                      src={img}
                      alt={`Work photo ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPortfolioImages((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      aria-label="Remove work photo"
                      className="absolute right-1 top-1 bg-black/75 p-1 text-white hover:bg-[#991B1B]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Short Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Position</label>
            <input
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
            />
          </div>

          <ServiceMenuEditor
            value={serviceMenu}
            defaultRateQar={Number(rateQar) || 30}
            onChange={setServiceMenu}
          />

          <div>
            <label className="mb-2 block text-xs font-medium">Working Days</label>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {DAY_KEYS.map((day) => {
                const active = workingDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`border py-2 text-xs font-semibold ${
                      active
                        ? 'border-[#F5C518] bg-[#F5C518] text-[#061C5C]'
                        : 'border-black/15 bg-white text-black/55'
                    }`}
                  >
                    {DAY_SHORT_LABELS[day]}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="bg-[#061C5C] px-6 py-3 text-sm font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C] disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      )}

      {activeTab === 'schedule' && <ScheduleManager barberId={currentBarber.id} />}

      {activeTab === 'appointments' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'pending', 'approved'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setApptFilter(f)}
                className={`px-3.5 py-2 text-xs font-semibold capitalize ${
                  apptFilter === f
                    ? 'bg-[#061C5C] text-white'
                    : 'border border-black/15 bg-white text-black/65'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="border border-black/10 bg-white overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                <tr>
                  <th className="px-5 py-3">Booking ID</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {filteredActive.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-black/55">
                      No active appointments found.
                    </td>
                  </tr>
                ) : (
                filteredActive.map((appt) => (
                  <tr key={appt.id}>
                    <td className="px-5 py-4 font-mono text-xs tabular-nums">{appt.id}</td>
                    <td className="px-5 py-4">
                      <p className="font-medium">{appt.customerName}</p>
                      <p className="font-mono text-xs text-black/55">{appt.customerPhone}</p>
                    </td>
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
                      <div className="inline-flex gap-2">
                        {appt.status === 'pending' && (
                          <>
                            <button
                              onClick={() => updateAppointmentStatus(appt.id, 'approved')}
                              className="bg-[#061C5C] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => updateAppointmentStatus(appt.id, 'rejected')}
                              className="border border-black/20 px-3 py-1.5 text-xs font-semibold text-[#991B1B]"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {appt.status === 'approved' && (
                          <>
                            <button
                              onClick={() => updateAppointmentStatus(appt.id, 'completed')}
                              className="bg-[#F5C518] px-3 py-1.5 text-xs font-bold text-[#061C5C]"
                            >
                              Complete
                            </button>
                            <button
                              onClick={() => updateAppointmentStatus(appt.id, 'cancelled')}
                              className="border border-black/20 px-3 py-1.5 text-xs font-semibold text-[#991B1B]"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationCenter
          title="My Notifications"
          subtitle="Booking requests, cancellations, and reschedule alerts."
          items={myNotifications}
        />
      )}

      {activeTab === 'history' && (
        <div className="border border-black/10 bg-white overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-sm">
            <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
              <tr>
                <th className="px-5 py-3">Booking ID</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Service</th>
                <th className="px-5 py-3">Date &amp; Time</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {historyAppointments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-black/55">
                    No past appointments yet.
                  </td>
                </tr>
              ) : (
              historyAppointments.map((appt) => (
                <tr key={appt.id}>
                  <td className="px-5 py-4 font-mono text-xs tabular-nums">{appt.id}</td>
                  <td className="px-5 py-4 font-medium">{appt.customerName}</td>
                  <td className="px-5 py-4">{appt.serviceName} ({appt.servicePrice} QAR)</td>
                  <td className="px-5 py-4 font-mono text-xs tabular-nums">
                    {formatDateDisplay(appt.date)} · {formatTime12Hour(appt.timeSlot)}
                  </td>
                  <td className="px-5 py-4">
                    <StatusLabel status={appt.status} />
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'settings' && (
        barberSchedule ? (
        <div className="max-w-xl space-y-5 border border-black/10 bg-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-[#0D0D0F]">
            Calendar Settings
          </h2>
          <div>
            <label className="mb-1.5 block text-xs font-medium">
              Buffer Between Appointments
            </label>
            <select
              value={barberSchedule.bufferMinutes}
              onChange={(e) =>
                void saveBarberSchedule({
                  ...barberSchedule,
                  bufferMinutes: Number(e.target.value) as 0 | 5 | 10 | 15,
                })
              }
              className="w-full border border-black/20 bg-white px-3.5 py-2.5 font-mono text-sm"
            >
              <option value={0}>0 minutes</option>
              <option value={5}>5 minutes</option>
              <option value={10}>10 minutes</option>
              <option value={15}>15 minutes</option>
            </select>
          </div>
          <label className="flex items-center justify-between gap-4 border border-black/10 bg-[#F7F7F5] px-4 py-3.5 text-sm">
            <span>Booking request alerts</span>
            <input
              type="checkbox"
              checked={barberSchedule.emailNotifications}
              onChange={(e) =>
                void saveBarberSchedule({
                  ...barberSchedule,
                  emailNotifications: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#061C5C]"
            />
          </label>
        </div>
        ) : (
        <div className="max-w-xl border border-black/10 bg-white p-6 sm:p-8">
          <p className="text-sm text-black/70">
            Save your working hours under <strong>My Schedule</strong> first to configure calendar settings.
          </p>
          <button
            onClick={() => setActiveTab('schedule')}
            className="mt-4 bg-[#061C5C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
          >
            Open My Schedule
          </button>
        </div>
        )
      )}
    </DashboardShell>
  );
};
