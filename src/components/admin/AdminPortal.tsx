import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Scissors,
  Users,
  Sparkles,
  CalendarDays,
  Mail,
  Plus,
  Pencil,
  Trash2,
  Search,
  Sheet,
  ExternalLink,
  Eye,
  X,
  Lock,
  RefreshCw,
  AlertTriangle,
  Loader2,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  XCircle,
  Bell,
  Star,
} from 'lucide-react';
import { useSalon } from '../../context/SalonContext';
import { AppointmentStatus, BarberProfile, SalonService } from '../../types/salon';
import { getBarberServices, RATING_LABELS } from '../../utils/barberServices';
import { DashboardShell, NavItem } from '../shared/DashboardShell';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';
import { MediaFallback } from '../shared/MediaFallback';
import { NotificationCenter } from '../shared/NotificationCenter';
import { StarRatingBadge } from '../shared/StarRating';
import { StatusLabel } from '../shared/StatusLabel';
import {
  formatAvailableDaysSummary,
  formatDateDisplay,
  formatHoursSummary,
  formatTime12Hour,
} from '../../utils/schedule';

type AdminTab =
  | 'overview'
  | 'sheets'
  | 'barbers'
  | 'customers'
  | 'services'
  | 'appointments'
  | 'reviews'
  | 'notifications'
  | 'messages';

type BarberFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'suspended';

export const AdminPortal: React.FC = () => {
  const {
    currentUser,
    barbers,
    customers,
    schedules,
    services,
    appointments,
    reviews,
    notifications,
    contactMessages,
    setBarberApproval,
    toggleBarberActive,
    addService,
    updateService,
    deleteService,
    updateAppointmentStatus,
    seedStarterServices,
    cloudAdminConnected,
    cloudLoading,
    cloudError,
    googleUser,
    sheetsConnected,
    spreadsheetId,
    spreadsheetTitle,
    spreadsheetUrl,
    lastSyncedAt,
    connectGoogleSheetsAuth,
    createAndLinkSpreadsheet,
    linkExistingSpreadsheet,
    syncNowToGoogleSheets,
  } = useSalon();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [searchText, setSearchText] = useState('');
  const [barberFilter, setBarberFilter] = useState<BarberFilter>('all');
  const [apptStatusFilter, setApptStatusFilter] = useState('all');
  const [inspectBarber, setInspectBarber] = useState<BarberProfile | null>(null);
  const [busyBarberId, setBusyBarberId] = useState<string | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  // Google Sheets state
  const [sheetInput, setSheetInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState('STYLE ZONE SALOON — Master Data');
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [confirmSyncAction, setConfirmSyncAction] = useState<'create' | 'sync' | null>(null);

  // Service Form state
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcName, setSvcName] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPrice, setSvcPrice] = useState('45');
  const [svcDuration, setSvcDuration] = useState('45');
  const [svcCategory, setSvcCategory] = useState('Hair');

  const pendingBarbers = useMemo(
    () => barbers.filter((b) => b.approvalStatus === 'pending'),
    [barbers]
  );
  const approvedBarbersCount = useMemo(
    () => barbers.filter((b) => b.approvalStatus === 'approved').length,
    [barbers]
  );
  const rejectedBarbersCount = useMemo(
    () => barbers.filter((b) => b.approvalStatus === 'rejected').length,
    [barbers]
  );
  const suspendedBarbersCount = useMemo(
    () => barbers.filter((b) => b.approvalStatus === 'approved' && !b.isActive).length,
    [barbers]
  );
  const pendingBookingsCount = useMemo(
    () => appointments.filter((a) => a.status === 'pending').length,
    [appointments]
  );
  const completedBookingsCount = useMemo(
    () => appointments.filter((a) => a.status === 'completed').length,
    [appointments]
  );

  const filteredBarbers = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return barbers.filter((b) => {
      const matchFilter =
        barberFilter === 'all' ||
        (barberFilter === 'suspended'
          ? b.approvalStatus === 'approved' && !b.isActive
          : b.approvalStatus === barberFilter);
      const matchQ =
        !q ||
        b.fullName.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.qid.toLowerCase().includes(q) ||
        b.nationality.toLowerCase().includes(q);
      return matchFilter && matchQ;
    });
  }, [barbers, searchText, barberFilter]);

  const filteredCustomers = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, searchText]);

  const filteredAppointments = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return appointments.filter((a) => {
      const matchStatus = apptStatusFilter === 'all' || a.status === apptStatusFilter;
      const matchQ =
        !q ||
        a.id.toLowerCase().includes(q) ||
        a.customerName.toLowerCase().includes(q) ||
        a.customerPhone.toLowerCase().includes(q) ||
        a.barberName.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [appointments, searchText, apptStatusFilter]);

  const unreadAdminNotifs = useMemo(
    () => notifications.filter((n) => n.recipientRole === 'admin' && !n.isRead).length,
    [notifications]
  );

  const barberNameById = useMemo(() => {
    const map: Record<string, string> = {};
    barbers.forEach((b) => {
      map[b.id] = b.fullName;
    });
    return map;
  }, [barbers]);

  const filteredReviews = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return reviews
      .filter((r) => {
        const bName = (barberNameById[r.barberId] || r.barberId).toLowerCase();
        return (
          !q ||
          r.customerName.toLowerCase().includes(q) ||
          bName.includes(q) ||
          r.serviceName.toLowerCase().includes(q) ||
          r.comment.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [reviews, searchText, barberNameById]);

  const inspectBarberOwnServices = useMemo(
    () =>
      inspectBarber
        ? services
            .filter((s) => s.barberId === inspectBarber.id)
            .sort((a, b) => a.price - b.price)
        : [],
    [inspectBarber, services]
  );

  const inspectBarberDisplayServices = useMemo(() => {
    if (!inspectBarber) return [];
    if (inspectBarberOwnServices.length > 0) return inspectBarberOwnServices;
    return getBarberServices(inspectBarber, services).map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      durationMinutes: item.durationMinutes,
      description: item.description || '',
      isActive: true,
    }));
  }, [inspectBarber, inspectBarberOwnServices, services]);

  if (!currentUser || currentUser.role !== 'admin' || !cloudAdminConnected) return null;

  const handleBarberApproval = async (
    barberId: string,
    status: 'approved' | 'rejected'
  ) => {
    setBusyBarberId(barberId);
    const res = await setBarberApproval(barberId, status);
    setBusyBarberId(null);
    if (res.ok && inspectBarber?.id === barberId) {
      setInspectBarber((prev) =>
        prev
          ? {
              ...prev,
              approvalStatus: status,
              isActive: status === 'approved',
            }
          : null
      );
    }
  };

  const handleToggleBarberActive = async (barberId: string) => {
    setBusyBarberId(barberId);
    const res = await toggleBarberActive(barberId);
    setBusyBarberId(null);
    if (res.ok && inspectBarber?.id === barberId) {
      setInspectBarber((prev) => (prev ? { ...prev, isActive: !prev.isActive } : null));
    }
  };

  const handleBookingStatusChange = async (
    appointmentId: string,
    status: AppointmentStatus
  ) => {
    setBusyBookingId(appointmentId);
    await updateAppointmentStatus(appointmentId, status);
    setBusyBookingId(null);
  };

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'sheets', label: 'Google Sheets Sync', icon: Sheet },
    {
      id: 'barbers',
      label: 'Manage Barbers',
      icon: Scissors,
      badgeCount: pendingBarbers.length,
    },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'services', label: 'Services (QAR)', icon: Sparkles },
    { id: 'appointments', label: 'Bookings', icon: CalendarDays },
    { id: 'reviews', label: 'Reviews', icon: Star, badgeCount: reviews.length },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badgeCount: unreadAdminNotifs,
    },
    {
      id: 'messages',
      label: 'Messages',
      icon: Mail,
      badgeCount: contactMessages.length,
    },
  ];

  const handleConnectGoogle = async () => {
    setSheetError('');
    setSheetBusy(true);
    const res = await connectGoogleSheetsAuth();
    setSheetBusy(false);
    if (!res.ok) setSheetError(res.error || 'Google Sign-In failed.');
  };

  const handleLinkExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSheetError('');
    setSheetBusy(true);
    const res = await linkExistingSpreadsheet(sheetInput);
    setSheetBusy(false);
    if (!res.ok) setSheetError(res.error || 'Failed to link spreadsheet.');
    else setSheetInput('');
  };

  const executeConfirmedSheetAction = async () => {
    const action = confirmSyncAction;
    setConfirmSyncAction(null);
    if (!action) return;
    setSheetError('');
    setSheetBusy(true);
    const res =
      action === 'create'
        ? await createAndLinkSpreadsheet(newSheetTitle)
        : await syncNowToGoogleSheets();
    setSheetBusy(false);
    if (!res.ok) setSheetError(res.error || 'Google Sheets sync failed.');
  };

  const startEditService = (svc: SalonService) => {
    setEditingServiceId(svc.id);
    setSvcName(svc.name);
    setSvcDesc(svc.description);
    setSvcPrice(String(svc.price));
    setSvcDuration(String(svc.durationMinutes));
    setSvcCategory(svc.category);
  };

  const resetServiceForm = () => {
    setEditingServiceId(null);
    setSvcName('');
    setSvcDesc('');
    setSvcPrice('45');
    setSvcDuration('45');
    setSvcCategory('Hair');
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcName.trim()) return;
    const payload = {
      name: svcName.trim(),
      description: svcDesc.trim() || 'Premium salon grooming service.',
      price: Math.max(0, Number(svcPrice) || 0),
      durationMinutes: Math.max(10, Number(svcDuration) || 30),
      category: svcCategory.trim() || 'Hair',
      isActive: true,
    };
    if (editingServiceId) updateService(editingServiceId, payload);
    else addService(payload);
    resetServiceForm();
  };

  const titles: Record<AdminTab, { title: string; sub: string }> = {
    overview: {
      title: 'Admin Overview (Owner Only)',
      sub: 'All private barber details, customer records, bookings & Google Sheets sync.',
    },
    sheets: {
      title: 'Google Sheets Sync',
      sub: 'Export Barbers (including QID, DOB, Nationality & QAR Rate), Customers, and Bookings directly to your Google Sheet.',
    },
    barbers: {
      title: 'Manage Barbers',
      sub: 'View private QID, Date of Birth, Nationality, work photos, and approve registrations.',
    },
    customers: {
      title: 'Customers Directory',
      sub: 'Phone numbers, Gmail accounts, gender, and booking counts.',
    },
    services: {
      title: 'Services Management (QAR)',
      sub: 'All prices are shown in Qatari Riyal (QAR).',
    },
    appointments: {
      title: 'All Bookings',
      sub: 'Every customer reservation across all barbers.',
    },
    reviews: {
      title: 'Customer Ratings & Reviews',
      sub: 'Verified reviews submitted by customers after completed bookings.',
    },
    notifications: {
      title: 'Booking Notifications',
      sub: 'Monitor notifications sent to customers, barbers, and admins.',
    },
    messages: {
      title: 'Contact Inquiries',
      sub: 'Messages sent from the homepage contact form.',
    },
  };

  return (
    <DashboardShell
      portalLabel="Admin Console"
      userName={currentUser.fullName}
      userEmail={currentUser.email}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => {
        setSearchText('');
        setActiveTab(id as AdminTab);
      }}
      pageTitle={titles[activeTab].title}
      pageSubtitle={titles[activeTab].sub}
      headerAction={
        <button
          onClick={() => setActiveTab('sheets')}
          className="inline-flex items-center gap-1.5 bg-[#061C5C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C] whitespace-nowrap"
        >
          <Sheet className="h-3.5 w-3.5" />
          <span>{sheetsConnected && spreadsheetId ? 'Sync Sheet' : 'Google Sheet'}</span>
        </button>
      }
    >
      {cloudError && (
        <div className="mb-6 flex items-start gap-3 border border-[#991B1B]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Firestore Sync Error</p>
            <p className="mt-0.5 text-xs">{cloudError}</p>
          </div>
        </div>
      )}

      {cloudLoading && (
        <div className="mb-6 flex items-center gap-2.5 border border-[#061C5C]/20 bg-[#F7F7F5] px-4 py-3 text-xs font-medium text-[#061C5C]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading live records from Firestore...</span>
        </div>
      )}

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {[
              { label: 'Total Barbers', value: barbers.length, accent: 'border-l-[#061C5C]', text: 'text-[#061C5C]' },
              { label: 'Pending Barbers', value: pendingBarbers.length, accent: 'border-l-[#F5C518]', text: 'text-[#8C6A28]' },
              { label: 'Approved Barbers', value: approvedBarbersCount, accent: 'border-l-[#166534]', text: 'text-[#166534]' },
              { label: 'Rejected Barbers', value: rejectedBarbersCount, accent: 'border-l-[#991B1B]', text: 'text-[#991B1B]' },
              { label: 'Total Customers', value: customers.length, accent: 'border-l-[#061C5C]', text: 'text-[#061C5C]' },
              { label: 'Total Bookings', value: appointments.length, accent: 'border-l-[#061C5C]', text: 'text-[#061C5C]' },
              { label: 'Pending Bookings', value: pendingBookingsCount, accent: 'border-l-[#F5C518]', text: 'text-[#8C6A28]' },
              { label: 'Completed Bookings', value: completedBookingsCount, accent: 'border-l-[#166534]', text: 'text-[#166534]' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className={`border border-black/10 border-l-4 bg-white p-4 sm:p-5 ${kpi.accent}`}
              >
                <p className="text-xs font-medium text-black/60">{kpi.label}</p>
                <p className={`mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${kpi.text}`}>
                  {cloudLoading ? '—' : kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="border border-black/10 bg-[#061C5C] p-6 text-white lg:col-span-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F5C518]">
                <Sheet className="h-4 w-4" />
                <span>Google Sheets Master Backup</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-semibold text-white">
                {sheetsConnected ? 'Connected to Google Sheets' : 'Connect your Google Sheet'}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-white/75">
                Export every barber’s private profile (QID, DOB, Nationality, QAR Rate), customer contacts, and bookings to your own private Google Sheet.
              </p>
              <button
                onClick={() => setActiveTab('sheets')}
                className="mt-5 w-full bg-[#F5C518] px-4 py-2.5 text-xs font-bold text-[#061C5C] hover:bg-white"
              >
                {spreadsheetId ? 'Open Sync Controls' : 'Set Up Google Sheet'}
              </button>
            </div>

            <div className="border border-black/10 bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-black/10 pb-3">
                <h2 className="font-display text-xl font-semibold text-[#0D0D0F]">
                  Pending Barber Approvals ({pendingBarbers.length})
                </h2>
                <button
                  onClick={() => {
                    setBarberFilter('pending');
                    setActiveTab('barbers');
                  }}
                  className="text-xs font-semibold text-[#061C5C] hover:underline"
                >
                  View all
                </button>
              </div>
              <p className="mt-2 text-xs text-black/55">
                Click <strong>Approve</strong> below to make a barber visible live in the Customer Portal &amp; Homepage.
              </p>
              {cloudLoading ? (
                <p className="py-8 text-center text-sm text-black/55">Loading pending requests...</p>
              ) : pendingBarbers.length === 0 ? (
                <p className="py-8 text-center text-sm text-black/55">
                  No pending barber registrations.
                </p>
              ) : (
                <div className="divide-y divide-black/10">
                  {pendingBarbers.map((barber) => (
                    <div
                      key={barber.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden border border-black/10">
                          <MediaFallback
                            src={barber.avatarUrl}
                            alt={barber.fullName}
                            label={barber.fullName}
                            variant="barber"
                            compact
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#0D0D0F]">
                            {barber.fullName} ({barber.rateQar} QAR)
                          </p>
                          <p className="font-mono text-xs text-black/55">
                            QID: {barber.qid || '—'} · {barber.nationality || '—'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => setInspectBarber(barber)}
                          className="border border-black/20 px-3 py-1.5 text-xs font-medium hover:border-[#061C5C]"
                        >
                          Details
                        </button>
                        <button
                          disabled={busyBarberId === barber.id}
                          onClick={() => void handleBarberApproval(barber.id, 'approved')}
                          className="bg-[#061C5C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                        >
                          {busyBarberId === barber.id ? 'Saving...' : 'Approve'}
                        </button>
                        <button
                          disabled={busyBarberId === barber.id}
                          onClick={() => void handleBarberApproval(barber.id, 'rejected')}
                          className="border border-[#991B1B]/40 px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-50"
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

          {!cloudLoading && services.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-black/15 bg-[#F7F7F5] p-5">
              <div>
                <p className="text-sm font-semibold text-[#061C5C]">
                  No salon services in the database yet
                </p>
                <p className="text-xs text-black/65">
                  Add services manually under the Services tab, or load the 6 starter services priced in QAR.
                </p>
              </div>
              <button
                onClick={() => void seedStarterServices()}
                className="bg-[#061C5C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
              >
                Load Starter Services (QAR)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Google Sheets Sync Tab */}
      {activeTab === 'sheets' && (
        <div className="max-w-3xl space-y-6">
          {sheetError && (
            <div className="border border-[#991B1B]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
              {sheetError}
            </div>
          )}

          {/* Step 1: Google Auth */}
          <div className="border border-black/10 bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#0D0D0F]">
              1. Google Account Connection
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-black/65">
              Sign in with Google to authorize writing your salon records to Google Sheets. Your access token stays strictly in memory for this session.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              {sheetsConnected && googleUser ? (
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-sm font-medium text-[#166534]">
                    Connected as <strong className="font-mono">{googleUser.email}</strong>
                  </span>
                  <GoogleSignInButton
                    onClick={handleConnectGoogle}
                    disabled={sheetBusy}
                    label="Reconnect Google"
                  />
                </div>
              ) : (
                <GoogleSignInButton
                  onClick={handleConnectGoogle}
                  disabled={sheetBusy}
                  label={sheetBusy ? 'Connecting...' : 'Sign in with Google'}
                />
              )}
            </div>
          </div>

          {/* Step 2: Create or Link Spreadsheet */}
          <div className="space-y-5 border border-black/10 bg-white p-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#0D0D0F]">
                2. Target Google Spreadsheet
              </h2>
              <p className="mt-1 text-xs text-black/65">
                Creates three tabs automatically: <strong>Barbers</strong> (including private QID, DOB, Nationality &amp; QAR Rate), <strong>Customers</strong>, and <strong>Bookings</strong>.
              </p>
            </div>

            {spreadsheetId && (
              <div className="flex flex-col justify-between gap-3 border border-[#061C5C]/25 bg-[#F7F7F5] p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-[#061C5C]">
                    {spreadsheetTitle || 'Linked Salon Spreadsheet'}
                  </p>
                  <p className="font-mono text-xs text-black/55">
                    ID: {spreadsheetId}
                    {lastSyncedAt && (
                      <> · Last synced: {new Date(lastSyncedAt).toLocaleString()}</>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {spreadsheetUrl && (
                    <a
                      href={spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 border border-black/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#0D0D0F]"
                    >
                      <span>Open Sheet</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={!sheetsConnected || sheetBusy}
                    onClick={() => setConfirmSyncAction('sync')}
                    className="inline-flex items-center gap-1.5 bg-[#061C5C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C] disabled:opacity-40"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${sheetBusy ? 'animate-spin' : ''}`} />
                    <span>Sync Now</span>
                  </button>
                </div>
              </div>
            )}

            <div className="grid gap-5 border-t border-black/10 pt-5 sm:grid-cols-2">
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-[#0D0D0F]">
                  Create a new spreadsheet
                </label>
                <input
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!sheetsConnected || sheetBusy}
                  onClick={() => setConfirmSyncAction('create')}
                  className="w-full bg-[#F5C518] px-4 py-2.5 text-xs font-bold text-[#061C5C] hover:bg-[#061C5C] hover:text-white disabled:opacity-40"
                >
                  Create &amp; Sync New Sheet
                </button>
              </div>

              <form onSubmit={handleLinkExisting} className="space-y-3">
                <label className="block text-xs font-semibold text-[#0D0D0F]">
                  Or link an existing Google Sheet URL / ID
                </label>
                <input
                  type="text"
                  value={sheetInput}
                  onChange={(e) => setSheetInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full border border-black/20 px-3 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!sheetsConnected || sheetBusy || !sheetInput.trim()}
                  className="w-full border border-black/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#0D0D0F] hover:border-[#061C5C] disabled:opacity-40"
                >
                  Link Existing Sheet
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Manage Barbers — Full PRIVATE Details Visible Here */}
      {activeTab === 'barbers' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border border-[#061C5C]/20 bg-[#F7F7F5] px-4 py-2.5 text-xs text-[#061C5C]">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>
              Admin-Only View: Private fields (QID, Date of Birth, Nationality, Email) are read from <span className="font-mono">barbers_private</span> and restricted strictly to authorized Admins.
            </span>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search name, email, phone, QID, nationality..."
                className="w-full border border-black/20 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${barbers.length})` },
                  { id: 'pending', label: `Pending (${pendingBarbers.length})` },
                  { id: 'approved', label: `Approved (${approvedBarbersCount})` },
                  { id: 'rejected', label: `Rejected (${rejectedBarbersCount})` },
                  { id: 'suspended', label: `Suspended (${suspendedBarbersCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setBarberFilter(tab.id)}
                  className={`px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    barberFilter === tab.id
                      ? 'bg-[#061C5C] text-white'
                      : 'border border-black/15 bg-white text-black/70 hover:border-[#061C5C]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border border-black/10 bg-white overflow-x-auto">
            {cloudLoading ? (
              <div className="flex items-center justify-center gap-2 py-14 text-sm text-black/60">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading barbers from Firestore...</span>
              </div>
            ) : filteredBarbers.length === 0 ? (
              <div className="py-14 text-center">
                <Scissors className="mx-auto h-7 w-7 text-black/25" />
                <p className="mt-2 text-sm font-medium text-[#0D0D0F]">
                  {barbers.length === 0
                    ? 'No barbers registered in Firestore yet.'
                    : 'No barbers match your search or selected filter.'}
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[1140px] text-left text-sm">
                <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                  <tr>
                    <th className="px-4 py-3">Barber</th>
                    <th className="px-4 py-3">Email &amp; Phone</th>
                    <th className="px-4 py-3">Nationality / Gender</th>
                    <th className="px-4 py-3">Date of Birth</th>
                    <th className="px-4 py-3">QID</th>
                    <th className="px-4 py-3">Rate / Service</th>
                    <th className="px-4 py-3">Profile</th>
                    <th className="px-4 py-3">Approval</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {filteredBarbers.map((barber) => {
                    const isBusy = busyBarberId === barber.id;
                    return (
                      <tr key={barber.id} className="align-middle hover:bg-[#FAF9F6]">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="h-11 w-11 shrink-0 overflow-hidden border border-black/15">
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
                              <p className="truncate font-semibold text-[#0D0D0F]">
                                {barber.fullName}
                              </p>
                              <p className="text-[11px] text-black/50">
                                {barber.position || 'Barber'}
                              </p>
                              <div className="mt-0.5">
                                <StarRatingBadge
                                  rating={barber.rating}
                                  count={barber.reviewCount}
                                  size="xs"
                                  showLabel={false}
                                />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-mono text-[#0D0D0F]">{barber.email || '—'}</p>
                          <p className="mt-0.5 font-mono text-black/60">{barber.phone || '—'}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-[#0D0D0F]">{barber.nationality || '—'}</p>
                          <p className="mt-0.5 text-black/55">{barber.gender || '—'}</p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-black/75">
                          {barber.dateOfBirth || '—'}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#0D0D0F]">
                          {barber.qid || '—'}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#061C5C] tabular-nums">
                          {barber.rateQar} QAR
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          {barber.profileCompleted ? (
                            <span className="inline-flex items-center gap-1 font-medium text-[#166534]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Completed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-[#8C6A28]">
                              <XCircle className="h-3.5 w-3.5" />
                              Incomplete
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <StatusLabel status={barber.approvalStatus} />
                            {barber.approvalStatus === 'approved' && !barber.isActive && (
                              <span className="text-[11px] font-semibold text-[#991B1B]">
                                Suspended
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              onClick={() => setInspectBarber(barber)}
                              className="inline-flex items-center gap-1 border border-black/20 px-2.5 py-1.5 text-xs font-medium hover:border-[#061C5C]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </button>
                            {barber.approvalStatus !== 'approved' && (
                              <button
                                disabled={isBusy}
                                onClick={() => void handleBarberApproval(barber.id, 'approved')}
                                className="bg-[#061C5C] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                              >
                                Approve
                              </button>
                            )}
                            {barber.approvalStatus !== 'rejected' && (
                              <button
                                disabled={isBusy}
                                onClick={() => void handleBarberApproval(barber.id, 'rejected')}
                                className="border border-[#991B1B]/40 px-2.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-50"
                              >
                                Reject
                              </button>
                            )}
                            {barber.approvalStatus === 'approved' && (
                              <button
                                disabled={isBusy}
                                onClick={() => void handleToggleBarberActive(barber.id)}
                                className="inline-flex items-center gap-1 border border-black/20 px-2.5 py-1.5 text-xs font-medium hover:border-[#061C5C] disabled:opacity-50"
                              >
                                {barber.isActive ? (
                                  <>
                                    <PauseCircle className="h-3.5 w-3.5 text-[#8C6A28]" />
                                    <span>Suspend</span>
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="h-3.5 w-3.5 text-[#166534]" />
                                    <span>Reactivate</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Customers */}
      {activeTab === 'customers' && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search name, phone, or email..."
              className="w-full border border-black/20 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#061C5C] focus:outline-none"
            />
          </div>
          <div className="border border-black/10 bg-white overflow-x-auto">
            {cloudLoading ? (
              <div className="flex items-center justify-center gap-2 py-14 text-sm text-black/60">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading customers from Firestore...</span>
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="py-14 text-center">
                <Users className="mx-auto h-7 w-7 text-black/25" />
                <p className="mt-2 text-sm font-medium text-[#0D0D0F]">
                  {customers.length === 0
                    ? 'No registered customers yet.'
                    : 'No customers match your search.'}
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                  <tr>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Phone</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Gender</th>
                    <th className="px-5 py-3">Joined</th>
                    <th className="px-5 py-3 text-right">Bookings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {filteredCustomers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAF9F6]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 shrink-0 overflow-hidden border border-black/10">
                            <MediaFallback
                              src={c.avatarUrl}
                              alt={c.fullName}
                              label={c.fullName}
                              variant="customer"
                              compact
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <span className="font-semibold text-[#0D0D0F]">{c.fullName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{c.phone || '—'}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-black/65">{c.email || '—'}</td>
                      <td className="px-5 py-3.5 text-xs">{c.gender || '—'}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-black/60 tabular-nums">
                        {formatDateDisplay(c.createdAt.slice(0, 10))}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#061C5C]">
                        {appointments.filter((a) => a.customerId === c.userId).length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Services (QAR) */}
      {activeTab === 'services' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveService}
            className="space-y-4 border border-black/10 bg-white p-6 lg:col-span-4 lg:self-start"
          >
            <h2 className="font-display text-xl font-semibold text-[#0D0D0F]">
              {editingServiceId ? 'Edit Service' : 'Add New Service'}
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium">Service Name *</label>
              <input
                type="text"
                required
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                className="w-full border border-black/20 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Price (QAR) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Duration (min)</label>
                <input
                  type="number"
                  min={10}
                  required
                  value={svcDuration}
                  onChange={(e) => setSvcDuration(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <input
                type="text"
                value={svcCategory}
                onChange={(e) => setSvcCategory(e.target.value)}
                className="w-full border border-black/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Description</label>
              <textarea
                rows={3}
                value={svcDesc}
                onChange={(e) => setSvcDesc(e.target.value)}
                className="w-full border border-black/20 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1.5 bg-[#061C5C] px-4 py-2.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingServiceId ? 'Update' : 'Add Service'}</span>
              </button>
              {editingServiceId && (
                <button
                  type="button"
                  onClick={resetServiceForm}
                  className="border border-black/20 px-4 py-2.5 text-xs"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {services.length === 0 && cloudAdminConnected && (
              <div className="border border-black/15 bg-white p-6 text-center">
                <p className="text-sm text-black/65">
                  Add your first service on the left or load starter services in QAR.
                </p>
                <button
                  onClick={() => void seedStarterServices()}
                  className="mt-4 bg-[#061C5C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
                >
                  Load Starter Services (6)
                </button>
              </div>
            )}
            {services.map((svc) => (
              <div
                key={svc.id}
                className="flex flex-col justify-between gap-3 border border-black/10 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="font-display text-lg font-semibold">{svc.name}</h3>
                    <span className="font-mono text-sm font-semibold text-[#061C5C] tabular-nums">
                      {svc.price} QAR
                    </span>
                    <span className="text-xs text-black/50">
                      {svc.category} · {svc.durationMinutes} min
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        svc.barberName
                          ? 'bg-[#F5C518]/25 text-[#061C5C]'
                          : 'bg-[#061C5C]/10 text-[#061C5C]'
                      }`}
                    >
                      {svc.barberName ? `Barber: ${svc.barberName}` : 'Global'}
                    </span>
                    {!svc.isActive && (
                      <span className="bg-black/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-black/60">
                        Paused
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-black/65">{svc.description}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => startEditService(svc)}
                    className="inline-flex items-center gap-1 border border-black/20 px-3 py-1.5 text-xs font-medium"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => deleteService(svc.id)}
                    className="inline-flex items-center gap-1 border border-black/20 px-3 py-1.5 text-xs font-medium text-[#991B1B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bookings */}
      {activeTab === 'appointments' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search booking ID, customer, phone, barber..."
                className="w-full border border-black/20 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'pending', 'approved', 'completed', 'rejected', 'cancelled'].map(
                (st) => (
                  <button
                    key={st}
                    onClick={() => setApptStatusFilter(st)}
                    className={`px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                      apptStatusFilter === st
                        ? 'bg-[#061C5C] text-white'
                        : 'border border-black/15 bg-white text-black/65 hover:border-[#061C5C]'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="border border-black/10 bg-white overflow-x-auto">
            {cloudLoading ? (
              <div className="flex items-center justify-center gap-2 py-14 text-sm text-black/60">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading bookings from Firestore...</span>
              </div>
            ) : filteredAppointments.length === 0 ? (
              <div className="py-14 text-center">
                <CalendarDays className="mx-auto h-7 w-7 text-black/25" />
                <p className="mt-2 text-sm font-medium text-[#0D0D0F]">
                  {appointments.length === 0
                    ? 'No bookings found in Firestore yet.'
                    : 'No bookings match your search or status filter.'}
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                  <tr>
                    <th className="px-4 py-3">Booking ID</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Barber</th>
                    <th className="px-4 py-3">Service</th>
                    <th className="px-4 py-3">Booking Date</th>
                    <th className="px-4 py-3">Booking Time</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Update Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {filteredAppointments.map((appt) => (
                    <tr key={appt.id} className="hover:bg-[#FAF9F6]">
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#061C5C]">
                        {appt.id}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#0D0D0F]">{appt.customerName}</p>
                        <p className="font-mono text-xs text-black/55">{appt.customerPhone || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 font-medium">{appt.barberName}</td>
                      <td className="px-4 py-3.5">
                        <p>{appt.serviceName}</p>
                        <p className="font-mono text-xs text-black/55 tabular-nums">
                          {appt.servicePrice} QAR
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums">
                        {formatDateDisplay(appt.date)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums">
                        {formatTime12Hour(appt.timeSlot)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusLabel status={appt.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <select
                          disabled={busyBookingId === appt.id}
                          value={appt.status}
                          onChange={(e) =>
                            void handleBookingStatusChange(
                              appt.id,
                              e.target.value as AppointmentStatus
                            )
                          }
                          className="border border-black/20 bg-white px-2.5 py-1.5 text-xs focus:border-[#061C5C] focus:outline-none disabled:opacity-50"
                        >
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="completed">Completed</option>
                          <option value="rejected">Rejected</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Customer Ratings & Reviews */}
      {activeTab === 'reviews' && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search customer, barber, service, or review..."
              className="w-full border border-black/20 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#061C5C] focus:outline-none"
            />
          </div>

          <div className="border border-black/10 bg-white overflow-x-auto">
            {filteredReviews.length === 0 ? (
              <div className="py-14 text-center">
                <Star className="mx-auto h-7 w-7 text-black/25" />
                <p className="mt-2 text-sm font-medium text-[#0D0D0F]">
                  {reviews.length === 0
                    ? 'No customer reviews submitted yet.'
                    : 'No reviews match your search.'}
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Barber</th>
                    <th className="px-4 py-3">Service</th>
                    <th className="px-4 py-3">Rating</th>
                    <th className="px-4 py-3">Comment</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {filteredReviews.map((rev) => (
                    <tr key={rev.id} className="hover:bg-[#FAF9F6]">
                      <td className="px-4 py-3.5 font-medium text-[#0D0D0F]">
                        {rev.customerName}
                      </td>
                      <td className="px-4 py-3.5 text-[#061C5C] font-medium">
                        {barberNameById[rev.barberId] || 'Barber'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-black/70">
                        {rev.serviceName}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-mono text-xs font-bold text-[#061C5C] tabular-nums">
                          {rev.rating}.0 ★
                        </span>
                        <span className="ml-1.5 text-[11px] text-black/55">
                          {RATING_LABELS[rev.rating] || ''}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-black/75 max-w-xs">
                        {rev.comment || '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-black/55 tabular-nums whitespace-nowrap">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Booking Notifications Monitor */}
      {activeTab === 'notifications' && (
        <NotificationCenter
          title="All Booking Notifications"
          subtitle="Monitor live notifications sent across customers, barbers, and admins."
          items={notifications}
          showRecipientRole
        />
      )}

      {/* Messages */}
      {activeTab === 'messages' && (
        <div className="space-y-3">
          {contactMessages.map((msg) => (
            <div key={msg.id} className="border border-black/10 bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-semibold">{msg.subject}</h3>
                <span className="text-xs text-black/55">
                  {msg.name} · {msg.email} {msg.phone ? `· ${msg.phone}` : ''}
                </span>
              </div>
              <p className="mt-2 text-sm text-black/75">{msg.message}</p>
            </div>
          ))}
        </div>
      )}

      {/* Explicit Confirmation Modal for Google Sheets Mutations */}
      {confirmSyncAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md border border-black/15 bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-2xl font-semibold text-[#061C5C]">
              {confirmSyncAction === 'create'
                ? 'Create & Sync Google Sheet?'
                : 'Overwrite Google Sheet Data?'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-black/70">
              {confirmSyncAction === 'create'
                ? `This will create "${newSheetTitle}" in your Google Sheets account and write:`
                : `This will replace the contents of the Barbers, Customers, and Bookings tabs in "${spreadsheetTitle || spreadsheetId}" with:`}
            </p>
            <ul className="mt-3 space-y-1 border border-black/10 bg-[#F7F7F5] px-4 py-3 font-mono text-xs text-[#0D0D0F] tabular-nums">
              <li>• {barbers.length} barbers (incl. QID, DOB, Nationality, QAR fee)</li>
              <li>• {customers.length} customers</li>
              <li>• {appointments.length} bookings</li>
            </ul>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSyncAction(null)}
                className="border border-black/20 px-4 py-2 text-xs font-semibold text-[#0D0D0F]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedSheetAction}
                className="bg-[#061C5C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
              >
                Confirm &amp; Sync
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Private Barber Details Modal (Admin Only) */}
      {inspectBarber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-black/15 bg-white shadow-2xl">
            <button
              onClick={() => setInspectBarber(null)}
              aria-label="Close modal"
              className="absolute right-4 top-4 bg-white p-1.5 text-[#0D0D0F]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex flex-col gap-5 bg-[#061C5C] p-6 text-white sm:flex-row sm:items-center">
              <div className="h-24 w-24 shrink-0 overflow-hidden border-2 border-[#F5C518]">
                <MediaFallback
                  src={inspectBarber.avatarUrl}
                  alt={inspectBarber.fullName}
                  label={inspectBarber.fullName}
                  variant="barber"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#F5C518]">
                  Private Admin Record
                </p>
                <h3 className="font-display text-3xl font-semibold text-white">
                  {inspectBarber.fullName}
                </h3>
                <p className="text-xs text-white/75">
                  {inspectBarber.position} · Charge Fee: {inspectBarber.rateQar} QAR
                </p>
                <div className="mt-1.5">
                  <StarRatingBadge
                    rating={inspectBarber.rating}
                    count={inspectBarber.reviewCount}
                    size="xs"
                    light
                  />
                </div>
              </div>
            </div>

            <div className="divide-y divide-black/10 p-6 text-sm">
              {[
                { label: 'Profile Status', value: inspectBarber.profileCompleted ? 'Completed' : 'Incomplete' },
                { label: 'Approval Status', value: inspectBarber.approvalStatus.toUpperCase() },
                { label: 'Visibility (Customers)', value: inspectBarber.approvalStatus === 'approved' && inspectBarber.profileCompleted && inspectBarber.isActive ? 'Visible to Customers' : inspectBarber.isActive ? 'Hidden (Awaiting Approval)' : 'Suspended (Hidden)' },
                { label: 'Qatar ID (QID — Private)', value: inspectBarber.qid || 'Not provided', mono: true },
                { label: 'Date of Birth (Private)', value: inspectBarber.dateOfBirth || 'Not provided', mono: true },
                { label: 'Nationality (Private)', value: inspectBarber.nationality || 'Not provided' },
                { label: 'Email (Private)', value: inspectBarber.email || 'Not provided', mono: true },
                { label: 'Phone Number', value: inspectBarber.phone || 'Not provided', mono: true },
                { label: 'Gender', value: inspectBarber.gender },
                { label: 'Experience', value: `${inspectBarber.yearsExperience} years`, mono: true },
                { label: 'Skills', value: inspectBarber.skills?.join(', ') || 'Not specified' },
                { label: 'Rate per Service (QAR)', value: `${inspectBarber.rateQar} QAR`, mono: true },
                { label: 'Available Days', value: formatAvailableDaysSummary(schedules[inspectBarber.id]) },
                { label: 'Available Hours', value: formatHoursSummary(schedules[inspectBarber.id]), mono: true },
              ].map((row) => (
                <div key={row.label} className="flex justify-between gap-4 py-2.5">
                  <span className="text-black/55">{row.label}</span>
                  <span className={`text-right font-medium text-[#0D0D0F] ${row.mono ? 'font-mono tabular-nums' : ''}`}>
                    {row.value}
                  </span>
                </div>
              ))}
              {inspectBarber.bio && (
                <div className="py-3">
                  <p className="text-xs font-medium text-black/55">Short Bio</p>
                  <p className="mt-1 text-sm text-[#0D0D0F]">{inspectBarber.bio}</p>
                </div>
              )}
              <div className="py-3">
                <p className="mb-2 text-xs font-semibold text-[#061C5C]">
                  Services &amp; Prices (QAR)
                </p>
                {inspectBarberDisplayServices.length === 0 ? (
                  <p className="text-xs text-black/50">No services configured yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {inspectBarberDisplayServices.map((svc) => (
                      <div
                        key={svc.id}
                        className="flex items-center justify-between gap-3 border border-black/10 bg-[#F7F7F5] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#0D0D0F]">{svc.name}</span>
                          <span className="ml-2 text-black/50">{svc.durationMinutes} min</span>
                          {!svc.isActive && (
                            <span className="ml-2 text-[10px] font-semibold uppercase text-[#991B1B]">
                              Paused
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-semibold text-[#061C5C] tabular-nums shrink-0">
                          {svc.price} QAR
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {inspectBarber.portfolioImages?.length > 0 && (
              <div className="px-6 pb-4">
                <p className="mb-2 text-xs font-semibold text-[#0D0D0F]">
                  Sample Work Photos
                </p>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {inspectBarber.portfolioImages.map((img, idx) => (
                    <div key={idx} className="aspect-square overflow-hidden border border-black/10">
                      <img
                        src={img}
                        alt={`Work sample ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-black/10 bg-[#F7F7F5] px-6 py-4">
              {inspectBarber.approvalStatus === 'approved' && (
                <button
                  disabled={busyBarberId === inspectBarber.id}
                  onClick={() => void handleToggleBarberActive(inspectBarber.id)}
                  className="border border-black/20 bg-white px-4 py-2 text-xs font-semibold text-[#0D0D0F] disabled:opacity-50"
                >
                  {inspectBarber.isActive ? 'Suspend Barber' : 'Reactivate Barber'}
                </button>
              )}
              {inspectBarber.approvalStatus !== 'rejected' && (
                <button
                  disabled={busyBarberId === inspectBarber.id}
                  onClick={() => void handleBarberApproval(inspectBarber.id, 'rejected')}
                  className="border border-[#991B1B]/40 bg-white px-4 py-2 text-xs font-semibold text-[#991B1B] disabled:opacity-50"
                >
                  Reject
                </button>
              )}
              {inspectBarber.approvalStatus !== 'approved' && (
                <button
                  disabled={busyBarberId === inspectBarber.id}
                  onClick={() => void handleBarberApproval(inspectBarber.id, 'approved')}
                  className="bg-[#061C5C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C] disabled:opacity-50"
                >
                  Approve &amp; Show to Customers
                </button>
              )}
              <button
                onClick={() => setInspectBarber(null)}
                className="border border-black/20 bg-white px-4 py-2 text-xs font-medium text-[#0D0D0F]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};
