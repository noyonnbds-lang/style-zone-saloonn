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
} from 'lucide-react';
import { useSalon } from '../../context/SalonContext';
import { BarberProfile, SalonService } from '../../types/salon';
import { DashboardShell, NavItem } from '../shared/DashboardShell';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';
import { MediaFallback } from '../shared/MediaFallback';
import { StatusLabel } from '../shared/StatusLabel';
import {
  formatAvailableDaysSummary,
  formatDateDisplay,
  formatHoursSummary,
  formatTime12Hour,
  getTodayISO,
} from '../../utils/schedule';

type AdminTab =
  | 'overview'
  | 'sheets'
  | 'barbers'
  | 'customers'
  | 'services'
  | 'appointments'
  | 'messages';

export const AdminPortal: React.FC = () => {
  const {
    currentUser,
    barbers,
    customers,
    schedules,
    services,
    appointments,
    contactMessages,
    setBarberApproval,
    toggleBarberActive,
    addService,
    updateService,
    deleteService,
    updateAppointmentStatus,
    seedStarterServices,
    cloudAdminConnected,
    loginAdminWithGoogle,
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
  const [apptStatusFilter, setApptStatusFilter] = useState('all');
  const [inspectBarber, setInspectBarber] = useState<BarberProfile | null>(null);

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

  const todayISO = getTodayISO();
  const pendingBarbers = barbers.filter((b) => b.approvalStatus === 'pending');
  const todaysAppointments = appointments.filter((a) => a.date === todayISO);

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
        a.barberName.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [appointments, searchText, apptStatusFilter]);

  if (!currentUser || currentUser.role !== 'admin') return null;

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
      {!cloudAdminConnected && (
        <div className="mb-6 flex flex-col justify-between gap-4 border-2 border-[#F5C518] bg-[#F8F4EB] p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-[#061C5C]">
              Connect Admin Google Account for Live Data
            </p>
            <p className="mt-1 text-xs text-black/70">
              Sign in with Google (<span className="font-mono">noyon.nbds@gmail.com</span>) to load live barber requests, customers, bookings, and approve barbers across all phones.
            </p>
          </div>
          <GoogleSignInButton
            onClick={() => void loginAdminWithGoogle()}
            label="Sign in with Google"
            className="shrink-0"
          />
        </div>
      )}

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Total Customers', value: customers.length },
              { label: 'Total Barbers', value: barbers.length },
              { label: 'Pending Approvals', value: pendingBarbers.length },
              { label: 'Total Bookings', value: appointments.length },
              { label: "Today's Bookings", value: todaysAppointments.length },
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
            <div className="border border-black/10 bg-[#061C5C] p-6 text-white lg:col-span-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F5C518]">
                <Sheet className="h-4 w-4" />
                <span>Google Sheets Master Backup</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-semibold text-white">
                {sheetsConnected ? 'Connected to Google Sheets' : 'Connect your Google Sheet'}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-white/75">
                Keep every barber’s private profile (QID, DOB, Nationality, QAR Rate), customer contacts, and bookings synced to your own private Google Sheet.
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
                  Pending Barber Approvals
                </h2>
                <button
                  onClick={() => setActiveTab('barbers')}
                  className="text-xs font-semibold text-[#061C5C]"
                >
                  Manage all
                </button>
              </div>
              {pendingBarbers.length === 0 ? (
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
                      <div>
                        <p className="text-sm font-semibold text-[#0D0D0F]">
                          {barber.fullName} ({barber.rateQar} QAR)
                        </p>
                        <p className="font-mono text-xs text-black/55">
                          QID: {barber.qid || 'N/A'} · {barber.nationality}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setInspectBarber(barber)}
                          className="border border-black/20 px-3 py-1.5 text-xs font-medium"
                        >
                          Check Data
                        </button>
                        <button
                          onClick={() => setBarberApproval(barber.id, 'approved')}
                          className="bg-[#061C5C] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => setBarberApproval(barber.id, 'rejected')}
                          className="border border-black/20 px-3 py-1.5 text-xs font-semibold text-[#991B1B]"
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

          {cloudAdminConnected && services.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-black/15 bg-[#F7F7F5] p-5">
              <div>
                <p className="text-sm font-semibold text-[#061C5C]">
                  No salon services in the database yet
                </p>
                <p className="text-xs text-black/65">
                  Load the 6 starter grooming services priced in QAR so customers can start booking immediately.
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
              Admin-Only View: Private fields (QID, Date of Birth, Nationality, Gmail) are visible ONLY here and in your Google Sheet.
            </span>
          </div>

          <div className="border border-black/10 bg-white overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                <tr>
                  <th className="px-4 py-3">Barber</th>
                  <th className="px-4 py-3">QID (Private)</th>
                  <th className="px-4 py-3">DOB / Nationality</th>
                  <th className="px-4 py-3">Rate</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {barbers.map((barber) => (
                  <tr key={barber.id}>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-[#0D0D0F]">{barber.fullName}</p>
                      <p className="text-xs text-black/55">
                        {barber.gender} · {barber.phone}
                      </p>
                      <p className="font-mono text-[11px] text-black/45">{barber.email}</p>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs tabular-nums">
                      {barber.qid || '—'}
                    </td>
                    <td className="px-4 py-4 text-xs">
                      <p className="font-mono tabular-nums">{barber.dateOfBirth || '—'}</p>
                      <p className="text-black/60">{barber.nationality || '—'}</p>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs font-semibold text-[#061C5C] tabular-nums">
                      {barber.rateQar} QAR
                    </td>
                    <td className="px-4 py-4 text-xs text-black/65">
                      {formatAvailableDaysSummary(schedules[barber.id])}
                    </td>
                    <td className="px-4 py-4">
                      <StatusLabel status={barber.approvalStatus} />
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setInspectBarber(barber)}
                          className="inline-flex items-center gap-1 border border-black/20 px-2.5 py-1.5 text-xs font-medium"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Full</span>
                        </button>
                        {barber.approvalStatus !== 'approved' && (
                          <button
                            onClick={() => setBarberApproval(barber.id, 'approved')}
                            className="bg-[#061C5C] px-2.5 py-1.5 text-xs font-semibold text-white"
                          >
                            Accept
                          </button>
                        )}
                        {barber.approvalStatus === 'pending' && (
                          <button
                            onClick={() => setBarberApproval(barber.id, 'rejected')}
                            className="border border-black/20 px-2.5 py-1.5 text-xs font-semibold text-[#991B1B]"
                          >
                            Reject
                          </button>
                        )}
                        {barber.approvalStatus === 'approved' && (
                          <button
                            onClick={() => toggleBarberActive(barber.id)}
                            className="border border-black/20 px-2.5 py-1.5 text-xs font-medium"
                          >
                            {barber.isActive ? 'Pause' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
              className="w-full border border-black/20 bg-white py-2.5 pl-9 pr-3 text-sm"
            />
          </div>
          <div className="border border-black/10 bg-white overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Gender</th>
                  <th className="px-5 py-3 text-right">Bookings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {filteredCustomers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-4 font-semibold">{c.fullName}</td>
                    <td className="px-5 py-4 font-mono text-xs tabular-nums">{c.phone || '—'}</td>
                    <td className="px-5 py-4 font-mono text-xs text-black/65">{c.email}</td>
                    <td className="px-5 py-4 text-xs">{c.gender || '—'}</td>
                    <td className="px-5 py-4 text-right font-mono text-xs font-semibold tabular-nums">
                      {appointments.filter((a) => a.customerId === c.userId).length}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                placeholder="Search booking, customer, barber..."
                className="w-full border border-black/20 bg-white py-2.5 pl-9 pr-3 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {['all', 'pending', 'approved', 'completed', 'rejected', 'cancelled'].map(
                (st) => (
                  <button
                    key={st}
                    onClick={() => setApptStatusFilter(st)}
                    className={`px-3 py-2 text-xs font-medium capitalize ${
                      apptStatusFilter === st
                        ? 'bg-[#061C5C] text-white'
                        : 'border border-black/15 bg-white text-black/65'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="border border-black/10 bg-white overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-black/10 bg-[#F7F7F5] text-xs font-semibold text-black/65">
                <tr>
                  <th className="px-5 py-3">Booking ID</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Barber</th>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {filteredAppointments.map((appt) => (
                  <tr key={appt.id}>
                    <td className="px-5 py-4 font-mono text-xs tabular-nums">{appt.id}</td>
                    <td className="px-5 py-4">
                      <p className="font-medium">{appt.customerName}</p>
                      <p className="font-mono text-xs text-black/55">{appt.customerPhone}</p>
                    </td>
                    <td className="px-5 py-4">{appt.barberName}</td>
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
                      <select
                        value={appt.status}
                        onChange={(e) =>
                          updateAppointmentStatus(
                            appt.id,
                            e.target.value as typeof appt.status
                          )
                        }
                        className="border border-black/20 bg-white px-2.5 py-1 text-xs"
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
          </div>
        </div>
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
              </div>
            </div>

            <div className="divide-y divide-black/10 p-6 text-sm">
              {[
                { label: 'Approval Status', value: inspectBarber.approvalStatus.toUpperCase() },
                { label: 'Qatar ID (QID — Private)', value: inspectBarber.qid || 'Not provided', mono: true },
                { label: 'Date of Birth (Private)', value: inspectBarber.dateOfBirth || 'Not provided', mono: true },
                { label: 'Nationality (Private)', value: inspectBarber.nationality || 'Not provided' },
                { label: 'Gmail (Private)', value: inspectBarber.email, mono: true },
                { label: 'Phone Number (Public)', value: inspectBarber.phone || 'Not provided', mono: true },
                { label: 'Gender (Public)', value: inspectBarber.gender },
                { label: 'Experience', value: `${inspectBarber.yearsExperience} years`, mono: true },
                { label: 'Skills', value: inspectBarber.skills?.join(', ') || 'Not specified' },
                { label: 'Charge Fee (QAR)', value: `${inspectBarber.rateQar} QAR`, mono: true },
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
              {inspectBarber.approvalStatus !== 'rejected' && (
                <button
                  onClick={() => {
                    setBarberApproval(inspectBarber.id, 'rejected');
                    setInspectBarber((prev) =>
                      prev ? { ...prev, approvalStatus: 'rejected' } : null
                    );
                  }}
                  className="border border-black/20 bg-white px-4 py-2 text-xs font-semibold text-[#991B1B]"
                >
                  Reject
                </button>
              )}
              {inspectBarber.approvalStatus !== 'approved' && (
                <button
                  onClick={() => {
                    setBarberApproval(inspectBarber.id, 'approved');
                    setInspectBarber((prev) =>
                      prev ? { ...prev, approvalStatus: 'approved', isActive: true } : null
                    );
                  }}
                  className="bg-[#061C5C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
                >
                  Accept &amp; Show to Customers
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
