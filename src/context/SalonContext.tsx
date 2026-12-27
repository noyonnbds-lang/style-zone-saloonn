import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  INITIAL_APPOINTMENTS,
  INITIAL_BARBERS,
  INITIAL_CUSTOMERS,
  INITIAL_MESSAGES,
  INITIAL_NOTIFICATIONS,
  INITIAL_SCHEDULES,
  INITIAL_SERVICES,
  INITIAL_USERS,
} from '../data/seedData';
import {
  AppNotification,
  AppRoute,
  Appointment,
  AppointmentStatus,
  AuthModalState,
  BarberProfile,
  BarberSchedule,
  ContactMessage,
  CustomerProfile,
  DayKey,
  Gender,
  SalonService,
  UserAccount,
  UserRole,
} from '../types/salon';
import {
  initGoogleAuth,
  signInWithGoogleSheets,
  signOutGoogle,
} from '../services/googleAuth';
import {
  createSalonSpreadsheet,
  getSpreadsheetMetadata,
  SheetsAuthError,
  syncSalonDataToSheets,
} from '../services/googleSheets';
import {
  createDefaultSchedule,
  formatTime12Hour,
  generateBookingId,
  generateId,
  isSlotBooked,
  minutesToTime,
  timeToMinutes,
} from '../utils/schedule';

const STORAGE_KEY = 'style_zone_saloon_state_v2';

interface PersistedState {
  users: UserAccount[];
  barbers: BarberProfile[];
  customers: CustomerProfile[];
  schedules: Record<string, BarberSchedule>;
  services: SalonService[];
  appointments: Appointment[];
  notifications: AppNotification[];
  contactMessages: ContactMessage[];
  currentUserId: string | null;
  spreadsheetId: string | null;
  spreadsheetTitle: string | null;
  spreadsheetUrl: string | null;
  lastSyncedAt: string | null;
}

function getDefaultState(): PersistedState {
  return {
    users: INITIAL_USERS,
    barbers: INITIAL_BARBERS,
    customers: INITIAL_CUSTOMERS,
    schedules: INITIAL_SCHEDULES,
    services: INITIAL_SERVICES,
    appointments: INITIAL_APPOINTMENTS,
    notifications: INITIAL_NOTIFICATIONS,
    contactMessages: INITIAL_MESSAGES,
    currentUserId: null,
    spreadsheetId: null,
    spreadsheetTitle: null,
    spreadsheetUrl: null,
    lastSyncedAt: null,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed.users || !parsed.barbers || !parsed.services) {
      return getDefaultState();
    }
    const merged: PersistedState = {
      ...getDefaultState(),
      ...parsed,
    };
    return {
      ...merged,
      users: merged.users.map((u) =>
        u.id === 'admin-owner' || u.role === 'admin'
          ? { ...u, email: ADMIN_EMAIL, passwordHash: '224452' }
          : u
      ),
    };
  } catch {
    return getDefaultState();
  }
}

interface ActionResult {
  ok: boolean;
  error?: string;
  appointment?: Appointment;
}

function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-()]/g, '');
}

interface SalonContextValue {
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  authModal: AuthModalState;
  openAuthModal: (portal: UserRole, mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  preselectedBarberId: string | null;
  setPreselectedBarberId: (id: string | null) => void;
  preselectedServiceId: string | null;
  setPreselectedServiceId: (id: string | null) => void;
  jumpToBooking: (barberId?: string, serviceId?: string) => void;

  users: UserAccount[];
  barbers: BarberProfile[];
  customers: CustomerProfile[];
  schedules: Record<string, BarberSchedule>;
  services: SalonService[];
  appointments: Appointment[];
  notifications: AppNotification[];
  contactMessages: ContactMessage[];
  currentUser: UserAccount | null;
  currentBarber: BarberProfile | null;
  currentCustomer: CustomerProfile | null;

  // Real Google Sheets OAuth state (token kept STRICTLY in memory)
  googleUser: User | null;
  sheetsConnected: boolean;
  spreadsheetId: string | null;
  spreadsheetTitle: string | null;
  spreadsheetUrl: string | null;
  lastSyncedAt: string | null;
  connectGoogleSheetsAuth: () => Promise<ActionResult>;
  createAndLinkSpreadsheet: (title?: string) => Promise<ActionResult>;
  linkExistingSpreadsheet: (spreadsheetId: string) => Promise<ActionResult>;
  syncNowToGoogleSheets: () => Promise<ActionResult>;

  // Auth actions
  loginCustomer: (identifier: string, password?: string) => ActionResult;
  registerCustomer: (
    fullName: string,
    email: string,
    phone: string,
    gender: Gender,
    password: string
  ) => ActionResult;
  loginBarber: (identifier: string, fullName?: string) => ActionResult;
  loginAdminPassword: (email: string, password: string) => ActionResult;
  loginAdminWithGoogle: () => Promise<ActionResult>;
  logout: () => void;

  // Profile actions
  updateCustomerProfile: (updates: {
    fullName: string;
    phone: string;
    gender?: Gender;
    avatarUrl?: string;
  }) => ActionResult;
  saveBarberProfile: (updates: {
    fullName: string;
    phone: string;
    gender: Gender;
    qid: string;
    dateOfBirth: string;
    nationality: string;
    rateQar: number;
    avatarUrl?: string;
    portfolioImages: string[];
    bio: string;
    yearsExperience: number;
    skills: string[];
    position: string;
    workingDays: DayKey[];
    completeOnboarding?: boolean;
  }) => ActionResult;

  // Schedule actions
  saveBarberSchedule: (schedule: BarberSchedule) => ActionResult;

  // Appointment actions
  bookAppointment: (input: {
    barberId: string;
    serviceId: string;
    date: string;
    timeSlot: string;
    customerName: string;
    customerPhone: string;
    notes?: string;
  }) => ActionResult;
  updateAppointmentStatus: (
    appointmentId: string,
    status: AppointmentStatus
  ) => ActionResult;

  // Admin actions
  setBarberApproval: (
    barberId: string,
    status: 'approved' | 'rejected'
  ) => ActionResult;
  toggleBarberActive: (barberId: string) => ActionResult;
  addService: (service: Omit<SalonService, 'id' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateService: (
    id: string,
    updates: Partial<Omit<SalonService, 'id' | 'createdAt' | 'updatedAt'>>
  ) => ActionResult;
  deleteService: (id: string) => ActionResult;

  // Notifications & Contact
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  submitContactMessage: (input: Omit<ContactMessage, 'id' | 'createdAt'>) => void;
  resetDemoData: () => void;

  // Toast feedback
  toast: { message: string; tone: 'success' | 'error' } | null;
  showToast: (message: string, tone?: 'success' | 'error') => void;
  clearToast: () => void;
}

const SalonContext = createContext<SalonContextValue | null>(null);

export const SalonProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [route, setRoute] = useState<AppRoute>(() => {
    const initial = loadInitialState();
    if (!initial.currentUserId) return 'home';
    const u = initial.users.find((x) => x.id === initial.currentUserId);
    if (!u) return 'home';
    if (u.role === 'admin') return 'admin';
    if (u.role === 'customer') return 'customer';
    const b = initial.barbers.find((x) => x.userId === u.id);
    if (b && !b.profileCompleted) return 'barber-onboarding';
    return 'barber';
  });
  const [authModal, setAuthModal] = useState<AuthModalState>({
    open: false,
    portal: 'customer',
    mode: 'login',
  });
  const [preselectedBarberId, setPreselectedBarberId] = useState<string | null>(null);
  const [preselectedServiceId, setPreselectedServiceId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(
    null
  );

  // Strict in-memory Google Auth & Sheets token state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [sheetsAccessToken, setSheetsAccessToken] = useState<string | null>(null);

  useEffect(() => {
    const unsub = initGoogleAuth((user, token) => {
      setGoogleUser(user);
      setSheetsAccessToken(token);
    });
    return unsub;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  };

  const clearToast = () => setToast(null);

  const openAuthModal = (portal: UserRole, mode: 'login' | 'register' = 'login') => {
    setAuthModal({ open: true, portal, mode });
  };

  const closeAuthModal = () => {
    setAuthModal((prev) => ({ ...prev, open: false }));
  };

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  const currentBarber = useMemo(() => {
    if (!currentUser || currentUser.role !== 'barber') return null;
    return state.barbers.find((b) => b.userId === currentUser.id) ?? null;
  }, [currentUser, state.barbers]);

  const currentCustomer = useMemo(() => {
    if (!currentUser || currentUser.role !== 'customer') return null;
    return state.customers.find((c) => c.userId === currentUser.id) ?? null;
  }, [currentUser, state.customers]);

  const jumpToBooking = (barberId?: string, serviceId?: string) => {
    if (barberId) setPreselectedBarberId(barberId);
    if (serviceId) setPreselectedServiceId(serviceId);
    if (currentUser && currentUser.role === 'customer') {
      setRoute('customer');
      return;
    }
    openAuthModal('customer', 'login');
  };

  // --- Google Sheets Connection & Sync ---
  const connectGoogleSheetsAuth = async (): Promise<ActionResult> => {
    try {
      const { user, accessToken } = await signInWithGoogleSheets();
      setGoogleUser(user);
      setSheetsAccessToken(accessToken);
      showToast(`Connected Google Sheets as ${user.email}.`);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google Sign-In was cancelled or blocked.';
      return { ok: false, error: msg };
    }
  };

  const loginAdminWithGoogle = async (): Promise<ActionResult> => {
    try {
      const { user, accessToken } = await signInWithGoogleSheets();
      setGoogleUser(user);
      setSheetsAccessToken(accessToken);

      const signedInEmail = (user.email || '').toLowerCase();
      if (signedInEmail !== ADMIN_EMAIL.toLowerCase()) {
        // Strict admin protection: only owner email enters Admin Console
        return {
          ok: false,
          error: `Only Admin (${ADMIN_EMAIL}) can access the Admin Console. You signed in as ${user.email}.`,
        };
      }

      const adminAccount = state.users.find((u) => u.role === 'admin');
      if (adminAccount) {
        setState((prev) => ({ ...prev, currentUserId: adminAccount.id }));
      }
      closeAuthModal();
      setRoute('admin');
      showToast(`Welcome Admin (${user.email}). Google Sheets is connected.`);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google Sign-In was cancelled or blocked. Allow pop-ups and try again.';
      return { ok: false, error: msg };
    }
  };

  const createAndLinkSpreadsheet = async (
    title = 'STYLE ZONE SALOON — Master Data'
  ): Promise<ActionResult> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Only Admin can connect Google Sheets.' };
    }
    if (!sheetsAccessToken) {
      return { ok: false, error: 'Please sign in with Google first.' };
    }
    try {
      const meta = await createSalonSpreadsheet(sheetsAccessToken, title);
      const syncRes = await syncSalonDataToSheets({
        spreadsheetId: meta.spreadsheetId,
        accessToken: sheetsAccessToken,
        barbers: state.barbers,
        schedules: state.schedules,
        customers: state.customers,
        appointments: state.appointments,
      });
      setState((prev) => ({
        ...prev,
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
        lastSyncedAt: syncRes.syncedAt,
      }));
      showToast(`Created & synced "${meta.title}" in Google Sheets.`);
      return { ok: true };
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        setSheetsAccessToken(null);
      }
      const msg = err instanceof Error ? err.message : 'Failed to create Google Sheet.';
      return { ok: false, error: msg };
    }
  };

  const linkExistingSpreadsheet = async (
    rawIdOrUrl: string
  ): Promise<ActionResult> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Only Admin can connect Google Sheets.' };
    }
    if (!sheetsAccessToken) {
      return { ok: false, error: 'Please sign in with Google first.' };
    }
    const trimmed = rawIdOrUrl.trim();
    const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const spreadsheetId = match ? match[1] : trimmed;
    if (!spreadsheetId) {
      return { ok: false, error: 'Enter a valid Google Sheet URL or Spreadsheet ID.' };
    }
    try {
      const meta = await getSpreadsheetMetadata(spreadsheetId, sheetsAccessToken);
      setState((prev) => ({
        ...prev,
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
      }));
      showToast(`Linked spreadsheet "${meta.title}". Click Sync Now to write data.`);
      return { ok: true };
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        setSheetsAccessToken(null);
      }
      const msg =
        err instanceof Error ? err.message : 'Could not access that Google Sheet.';
      return { ok: false, error: msg };
    }
  };

  const syncNowToGoogleSheets = async (): Promise<ActionResult> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Only Admin can sync data to Google Sheets.' };
    }
    if (!sheetsAccessToken) {
      return { ok: false, error: 'Please sign in with Google to refresh your session.' };
    }
    if (!state.spreadsheetId) {
      return { ok: false, error: 'Create or link a Google Sheet first.' };
    }
    try {
      const syncRes = await syncSalonDataToSheets({
        spreadsheetId: state.spreadsheetId,
        accessToken: sheetsAccessToken,
        barbers: state.barbers,
        schedules: state.schedules,
        customers: state.customers,
        appointments: state.appointments,
      });
      setState((prev) => ({
        ...prev,
        lastSyncedAt: syncRes.syncedAt,
      }));
      showToast(
        `Synced ${syncRes.barbersCount} barbers, ${syncRes.customersCount} customers, and ${syncRes.bookingsCount} bookings to Google Sheets.`
      );
      return { ok: true };
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        setSheetsAccessToken(null);
      }
      const msg =
        err instanceof Error ? err.message : 'Google Sheets sync failed.';
      return { ok: false, error: msg };
    }
  };

  // --- Customer Auth (Phone OR Gmail/Email) ---
  const loginCustomer = (identifierRaw: string, password?: string): ActionResult => {
    const idClean = identifierRaw.trim();
    if (!idClean) {
      return { ok: false, error: 'Enter your phone number or Gmail address.' };
    }
    const isEmail = idClean.includes('@');
    const normalizedPhone = normalizePhone(idClean);

    const existing = state.users.find((u) => {
      if (isEmail) return u.email.toLowerCase() === idClean.toLowerCase();
      return normalizePhone(u.phone) === normalizedPhone && normalizedPhone.length >= 6;
    });

    if (existing) {
      if (existing.role !== 'customer') {
        return {
          ok: false,
          error: `This ${isEmail ? 'email' : 'phone number'} is registered as a ${existing.role} account.`,
        };
      }
      if (password && existing.passwordHash && existing.passwordHash !== password) {
        return { ok: false, error: 'Incorrect password.' };
      }
      setState((prev) => ({ ...prev, currentUserId: existing.id }));
      closeAuthModal();
      setRoute('customer');
      showToast(`Welcome back, ${existing.fullName}.`);
      return { ok: true };
    }

    // If logging in by phone or Gmail and not found, guide them smoothly to register OR create quick profile
    return {
      ok: false,
      error: `No customer account found for "${idClean}". Switch to Register to create one.`,
    };
  };

  const registerCustomer = (
    fullName: string,
    emailRaw: string,
    phoneRaw: string,
    gender: Gender,
    password: string
  ): ActionResult => {
    const email = emailRaw.trim().toLowerCase();
    const phone = phoneRaw.trim();
    if (!fullName.trim() || (!email && !phone)) {
      return {
        ok: false,
        error: 'Enter your name and either a phone number or Gmail address.',
      };
    }
    const effectiveEmail = email || `${normalizePhone(phone)}@phone.stylezone.local`;
    if (
      state.users.some(
        (u) =>
          (email && u.email.toLowerCase() === email) ||
          (phone && normalizePhone(u.phone) === normalizePhone(phone) && normalizePhone(phone).length >= 6)
      )
    ) {
      return { ok: false, error: 'An account with this email or phone already exists.' };
    }
    const now = new Date().toISOString();
    const id = generateId('customer');
    const newUser: UserAccount = {
      id,
      email: effectiveEmail,
      passwordHash: password || undefined,
      role: 'customer',
      fullName: fullName.trim(),
      phone,
      gender,
      authProvider: email ? 'google' : 'phone',
      createdAt: now,
    };
    const newCustomer: CustomerProfile = {
      id,
      userId: id,
      fullName: fullName.trim(),
      email: effectiveEmail,
      phone,
      gender,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      customers: [...prev.customers, newCustomer],
      currentUserId: id,
    }));
    closeAuthModal();
    setRoute('customer');
    showToast('Customer account created.');
    return { ok: true };
  };

  // --- Barber Auth (Gmail ID OR Phone Number) ---
  const loginBarber = (identifierRaw: string, fullNameRaw?: string): ActionResult => {
    const idClean = identifierRaw.trim();
    if (!idClean) {
      return { ok: false, error: 'Enter your Gmail address or phone number.' };
    }
    const isEmail = idClean.includes('@');
    const normalizedPhone = normalizePhone(idClean);

    if (!isEmail && normalizedPhone.length < 6) {
      return { ok: false, error: 'Enter a valid Gmail address or phone number.' };
    }

    const existing = state.users.find((u) => {
      if (isEmail) return u.email.toLowerCase() === idClean.toLowerCase();
      return normalizePhone(u.phone) === normalizedPhone;
    });

    if (existing) {
      if (existing.role !== 'barber') {
        return {
          ok: false,
          error: `This ${isEmail ? 'email' : 'phone number'} belongs to a ${existing.role} account.`,
        };
      }
      const barber = state.barbers.find((b) => b.userId === existing.id);
      setState((prev) => ({ ...prev, currentUserId: existing.id }));
      closeAuthModal();
      if (barber && !barber.profileCompleted) {
        setRoute('barber-onboarding');
      } else {
        setRoute('barber');
      }
      showToast(`Welcome back, ${existing.fullName}.`);
      return { ok: true };
    }

    // First-time barber login -> route directly to full profile onboarding
    const now = new Date().toISOString();
    const id = generateId('barber');
    const fullName =
      fullNameRaw?.trim() || (isEmail ? idClean.split('@')[0] : 'New Barber');
    const email = isEmail
      ? idClean.toLowerCase()
      : `${normalizedPhone}@barber.stylezone.local`;
    const phone = isEmail ? '' : idClean;

    const newUser: UserAccount = {
      id,
      email,
      role: 'barber',
      fullName,
      phone,
      gender: 'Male',
      authProvider: isEmail ? 'google' : 'phone',
      createdAt: now,
    };
    const newBarber: BarberProfile = {
      id,
      userId: id,
      fullName,
      email,
      phone,
      gender: 'Male',
      qid: '',
      dateOfBirth: '',
      nationality: '',
      rateQar: 40,
      portfolioImages: [],
      bio: '',
      yearsExperience: 1,
      skills: ['Haircut'],
      position: 'Barber',
      workingDays: ['monday', 'tuesday', 'thursday', 'friday', 'saturday'],
      approvalStatus: 'pending',
      profileCompleted: false,
      isActive: true,
      rating: 5.0,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    const defaultSchedule = createDefaultSchedule(id, newBarber.workingDays);
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      barbers: [...prev.barbers, newBarber],
      schedules: { ...prev.schedules, [id]: defaultSchedule },
      currentUserId: id,
    }));
    closeAuthModal();
    setRoute('barber-onboarding');
    showToast('Complete your private barber details for Admin review.');
    return { ok: true };
  };

  const loginAdminPassword = (emailRaw: string, password: string): ActionResult => {
    const email = emailRaw.trim().toLowerCase();
    const admin = state.users.find(
      (u) => u.role === 'admin' && u.email.toLowerCase() === email
    );
    if (!admin || admin.passwordHash !== password) {
      return {
        ok: false,
        error: `Invalid admin credentials. Owner email: ${ADMIN_EMAIL}`,
      };
    }
    setState((prev) => ({ ...prev, currentUserId: admin.id }));
    closeAuthModal();
    setRoute('admin');
    showToast('Signed in to Admin Console.');
    return { ok: true };
  };

  const logout = () => {
    setState((prev) => ({ ...prev, currentUserId: null }));
    setPreselectedBarberId(null);
    setPreselectedServiceId(null);
    setRoute('home');
    void signOutGoogle().catch(() => {});
    showToast('You have been signed out.');
  };

  const updateCustomerProfile: SalonContextValue['updateCustomerProfile'] = (
    updates
  ) => {
    if (!currentUser || currentUser.role !== 'customer') {
      return { ok: false, error: 'Unauthorized action.' };
    }
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              fullName: updates.fullName.trim() || u.fullName,
              phone: updates.phone.trim(),
              gender: updates.gender ?? u.gender,
              avatarUrl: updates.avatarUrl ?? u.avatarUrl,
            }
          : u
      ),
      customers: prev.customers.map((c) =>
        c.userId === currentUser.id
          ? {
              ...c,
              fullName: updates.fullName.trim() || c.fullName,
              phone: updates.phone.trim(),
              gender: updates.gender ?? c.gender,
              avatarUrl: updates.avatarUrl ?? c.avatarUrl,
              updatedAt: now,
            }
          : c
      ),
    }));
    showToast('Profile updated.');
    return { ok: true };
  };

  const saveBarberProfile: SalonContextValue['saveBarberProfile'] = (updates) => {
    if (!currentUser || currentUser.role !== 'barber') {
      return { ok: false, error: 'Unauthorized action.' };
    }
    if (!updates.fullName.trim() || !updates.phone.trim()) {
      return { ok: false, error: 'Full name and phone number are required.' };
    }
    if (!updates.qid.trim()) {
      return { ok: false, error: 'Qatar ID (QID) is required for Admin verification.' };
    }
    const now = new Date().toISOString();
    setState((prev) => {
      const existingSchedule = prev.schedules[currentUser.id];
      const nextSchedule = existingSchedule
        ? {
            ...existingSchedule,
            days: Object.fromEntries(
              Object.entries(existingSchedule.days).map(([dayKey, dayValue]) => [
                dayKey,
                updates.workingDays.includes(dayKey as DayKey)
                  ? {
                      ...dayValue,
                      enabled: true,
                      periods:
                        dayValue.periods.length > 0
                          ? dayValue.periods
                          : [{ id: `${dayKey}-p1`, start: '09:00', end: '21:00' }],
                    }
                  : { ...dayValue, enabled: false },
              ])
            ) as BarberSchedule['days'],
            updatedAt: now,
          }
        : createDefaultSchedule(currentUser.id, updates.workingDays);

      return {
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                fullName: updates.fullName.trim(),
                phone: updates.phone.trim(),
                gender: updates.gender,
                avatarUrl: updates.avatarUrl ?? u.avatarUrl,
              }
            : u
        ),
        barbers: prev.barbers.map((b) =>
          b.userId === currentUser.id
            ? {
                ...b,
                fullName: updates.fullName.trim(),
                phone: updates.phone.trim(),
                gender: updates.gender,
                qid: updates.qid.trim(),
                dateOfBirth: updates.dateOfBirth,
                nationality: updates.nationality.trim(),
                rateQar: Math.max(0, Number(updates.rateQar) || 0),
                avatarUrl: updates.avatarUrl ?? b.avatarUrl,
                portfolioImages: updates.portfolioImages,
                bio: updates.bio.trim(),
                yearsExperience: Math.max(0, Number(updates.yearsExperience) || 0),
                skills: updates.skills.length > 0 ? updates.skills : ['Haircut'],
                position: updates.position.trim() || 'Barber',
                workingDays: updates.workingDays,
                profileCompleted: true,
                updatedAt: now,
              }
            : b
        ),
        schedules: updates.completeOnboarding
          ? { ...prev.schedules, [currentUser.id]: nextSchedule }
          : prev.schedules,
        notifications: updates.completeOnboarding
          ? [
              {
                id: generateId('notif'),
                recipientId: 'admin-owner',
                recipientRole: 'admin',
                title: 'New Barber Account Request',
                message: `${updates.fullName.trim()} (${updates.phone.trim()}) submitted their profile & QID (${updates.qid.trim()}) for approval.`,
                isRead: false,
                createdAt: now,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      };
    });
    if (updates.completeOnboarding) {
      setRoute('barber');
      showToast('Request sent to Admin! Your ID will appear to customers after Admin approves.');
    } else {
      showToast('Barber profile updated. Private fields remain visible only to Admin.');
    }
    return { ok: true };
  };

  const saveBarberSchedule: SalonContextValue['saveBarberSchedule'] = (schedule) => {
    if (!currentUser || currentUser.role !== 'barber' || currentUser.id !== schedule.barberId) {
      return { ok: false, error: 'You can only edit your own schedule.' };
    }
    const now = new Date().toISOString();
    const activeDays = (Object.keys(schedule.days) as DayKey[]).filter(
      (d) => schedule.days[d].enabled && schedule.days[d].periods.length > 0
    );
    setState((prev) => ({
      ...prev,
      schedules: {
        ...prev.schedules,
        [schedule.barberId]: { ...schedule, updatedAt: now },
      },
      barbers: prev.barbers.map((b) =>
        b.userId === schedule.barberId
          ? { ...b, workingDays: activeDays, updatedAt: now }
          : b
      ),
    }));
    showToast('Schedule saved. Customer availability updated immediately.');
    return { ok: true };
  };

  const bookAppointment: SalonContextValue['bookAppointment'] = (input) => {
    if (!currentUser || currentUser.role !== 'customer') {
      return { ok: false, error: 'Please sign in as a customer to book.' };
    }
    const barber = state.barbers.find((b) => b.id === input.barberId);
    if (!barber || barber.approvalStatus !== 'approved' || !barber.isActive) {
      return { ok: false, error: 'Selected barber is not currently available.' };
    }
    const service = state.services.find((s) => s.id === input.serviceId && s.isActive);
    if (!service) {
      return { ok: false, error: 'Selected service is no longer available.' };
    }
    const schedule = state.schedules[barber.id];
    const slotDuration = schedule?.slotDurationMinutes || 45;
    const endTime = minutesToTime(timeToMinutes(input.timeSlot) + slotDuration);

    if (isSlotBooked(barber.id, input.date, input.timeSlot, endTime, state.appointments)) {
      return {
        ok: false,
        error: 'That time slot was just booked. Please pick another time.',
      };
    }

    const now = new Date().toISOString();
    const appointment: Appointment = {
      id: generateBookingId(),
      customerId: currentUser.id,
      customerName: input.customerName.trim(),
      customerEmail: currentUser.email,
      customerPhone: input.customerPhone.trim(),
      barberId: barber.id,
      barberName: barber.fullName,
      barberRateQar: barber.rateQar,
      serviceId: service.id,
      serviceName: service.name,
      servicePrice: service.price,
      serviceDuration: slotDuration,
      date: input.date,
      timeSlot: input.timeSlot,
      endTime,
      notes: input.notes?.trim() || '',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    const barberNotif: AppNotification = {
      id: generateId('notif'),
      recipientId: barber.userId,
      recipientRole: 'barber',
      title: 'New Booking Request',
      message: `${appointment.customerName} requested ${service.name} (${appointment.id}) for ${input.date} at ${formatTime12Hour(input.timeSlot)}.`,
      appointmentId: appointment.id,
      isRead: false,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      appointments: [appointment, ...prev.appointments],
      notifications: [barberNotif, ...prev.notifications],
    }));

    showToast(`Booking ${appointment.id} confirmed (${service.price} QAR).`);
    return { ok: true, appointment };
  };

  const updateAppointmentStatus: SalonContextValue['updateAppointmentStatus'] = (
    appointmentId,
    nextStatus
  ) => {
    if (!currentUser) return { ok: false, error: 'Sign in required.' };
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!appt) return { ok: false, error: 'Appointment not found.' };

    if (currentUser.role === 'customer') {
      if (appt.customerId !== currentUser.id || nextStatus !== 'cancelled') {
        return { ok: false, error: 'Customers can only cancel their own appointments.' };
      }
    } else if (currentUser.role === 'barber') {
      if (appt.barberId !== currentUser.id) {
        return { ok: false, error: 'You can only manage your own assigned appointments.' };
      }
    } else if (currentUser.role !== 'admin') {
      return { ok: false, error: 'Unauthorized.' };
    }

    const now = new Date().toISOString();
    const newNotifs: AppNotification[] = [];

    if (nextStatus === 'approved') {
      newNotifs.push({
        id: generateId('notif'),
        recipientId: appt.customerId,
        recipientRole: 'customer',
        title: 'Appointment Approved',
        message: `${appt.barberName} approved your ${appt.serviceName} (${appt.id}) on ${appt.date} at ${formatTime12Hour(appt.timeSlot)}.`,
        appointmentId: appt.id,
        isRead: false,
        createdAt: now,
      });
    } else if (nextStatus === 'rejected') {
      newNotifs.push({
        id: generateId('notif'),
        recipientId: appt.customerId,
        recipientRole: 'customer',
        title: 'Appointment Rejected',
        message: `${appt.barberName} could not accept ${appt.id} on ${appt.date} at ${formatTime12Hour(appt.timeSlot)}.`,
        appointmentId: appt.id,
        isRead: false,
        createdAt: now,
      });
    } else if (nextStatus === 'cancelled') {
      if (currentUser.role === 'customer') {
        newNotifs.push({
          id: generateId('notif'),
          recipientId: appt.barberId,
          recipientRole: 'barber',
          title: 'Appointment Cancelled',
          message: `${appt.customerName} cancelled ${appt.serviceName} (${appt.id}).`,
          appointmentId: appt.id,
          isRead: false,
          createdAt: now,
        });
      } else {
        newNotifs.push({
          id: generateId('notif'),
          recipientId: appt.customerId,
          recipientRole: 'customer',
          title: 'Appointment Cancelled',
          message: `Your ${appt.serviceName} booking (${appt.id}) was cancelled.`,
          appointmentId: appt.id,
          isRead: false,
          createdAt: now,
        });
      }
    }

    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === appointmentId ? { ...a, status: nextStatus, updatedAt: now } : a
      ),
      notifications: [...newNotifs, ...prev.notifications],
    }));

    showToast(`Appointment ${appt.id} updated to ${nextStatus}.`);
    return { ok: true };
  };

  const setBarberApproval: SalonContextValue['setBarberApproval'] = (
    barberId,
    status
  ) => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Admin privileges required.' };
    }
    const targetBarber = state.barbers.find((b) => b.id === barberId);
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      barbers: prev.barbers.map((b) =>
        b.id === barberId
          ? {
              ...b,
              approvalStatus: status,
              isActive: status === 'approved' ? true : b.isActive,
              updatedAt: now,
            }
          : b
      ),
      notifications: targetBarber
        ? [
            {
              id: generateId('notif'),
              recipientId: targetBarber.userId,
              recipientRole: 'barber',
              title:
                status === 'approved'
                  ? 'Account Approved — Now Live'
                  : 'Account Request Rejected',
              message:
                status === 'approved'
                  ? 'Admin accepted your barber account. Your profile is now visible to customers.'
                  : 'Admin rejected your barber account request. Please update your details and contact the salon owner.',
              isRead: false,
              createdAt: now,
            },
            ...prev.notifications,
          ]
        : prev.notifications,
    }));
    showToast(
      status === 'approved'
        ? 'Barber accepted and now visible to customers.'
        : 'Barber request rejected.'
    );
    return { ok: true };
  };

  const toggleBarberActive: SalonContextValue['toggleBarberActive'] = (barberId) => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Admin privileges required.' };
    }
    setState((prev) => ({
      ...prev,
      barbers: prev.barbers.map((b) =>
        b.id === barberId
          ? { ...b, isActive: !b.isActive, updatedAt: new Date().toISOString() }
          : b
      ),
    }));
    showToast('Barber visibility updated.');
    return { ok: true };
  };

  const addService: SalonContextValue['addService'] = (serviceData) => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Admin privileges required.' };
    }
    const now = new Date().toISOString();
    const newService: SalonService = {
      ...serviceData,
      id: generateId('svc'),
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, services: [...prev.services, newService] }));
    showToast(`Service "${newService.name}" added (${newService.price} QAR).`);
    return { ok: true };
  };

  const updateService: SalonContextValue['updateService'] = (id, updates) => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Admin privileges required.' };
    }
    setState((prev) => ({
      ...prev,
      services: prev.services.map((s) =>
        s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
      ),
    }));
    showToast('Service updated.');
    return { ok: true };
  };

  const deleteService: SalonContextValue['deleteService'] = (id) => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Admin privileges required.' };
    }
    setState((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== id),
    }));
    showToast('Service removed.');
    return { ok: true };
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, isRead: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.recipientId === currentUser.id ? { ...n, isRead: true } : n
      ),
    }));
  };

  const submitContactMessage = (
    input: Omit<ContactMessage, 'id' | 'createdAt'>
  ) => {
    const newMsg: ContactMessage = {
      ...input,
      id: generateId('msg'),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      contactMessages: [newMsg, ...prev.contactMessages],
    }));
    showToast('Message received by STYLE ZONE SALOON Admin.');
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(getDefaultState());
    setRoute('home');
    showToast('Demo data restored.');
  };

  const value: SalonContextValue = {
    route,
    setRoute,
    authModal,
    openAuthModal,
    closeAuthModal,
    preselectedBarberId,
    setPreselectedBarberId,
    preselectedServiceId,
    setPreselectedServiceId,
    jumpToBooking,
    users: state.users,
    barbers: state.barbers,
    customers: state.customers,
    schedules: state.schedules,
    services: state.services,
    appointments: state.appointments,
    notifications: state.notifications,
    contactMessages: state.contactMessages,
    currentUser,
    currentBarber,
    currentCustomer,
    googleUser,
    sheetsConnected: Boolean(sheetsAccessToken),
    spreadsheetId: state.spreadsheetId,
    spreadsheetTitle: state.spreadsheetTitle,
    spreadsheetUrl: state.spreadsheetUrl,
    lastSyncedAt: state.lastSyncedAt,
    connectGoogleSheetsAuth,
    createAndLinkSpreadsheet,
    linkExistingSpreadsheet,
    syncNowToGoogleSheets,
    loginCustomer,
    registerCustomer,
    loginBarber,
    loginAdminPassword,
    loginAdminWithGoogle,
    logout,
    updateCustomerProfile,
    saveBarberProfile,
    saveBarberSchedule,
    bookAppointment,
    updateAppointmentStatus,
    setBarberApproval,
    toggleBarberActive,
    addService,
    updateService,
    deleteService,
    markNotificationRead,
    markAllNotificationsRead,
    submitContactMessage,
    resetDemoData,
    toast,
    showToast,
    clearToast,
  };

  return <SalonContext.Provider value={value}>{children}</SalonContext.Provider>;
};

export function useSalon(): SalonContextValue {
  const ctx = useContext(SalonContext);
  if (!ctx) throw new Error('useSalon must be used inside SalonProvider');
  return ctx;
}
