import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, INITIAL_SERVICES } from '../data/seedData';
import {
  AppNotification,
  AppRoute,
  Appointment,
  AppointmentStatus,
  AuthModalState,
  BarberProfile,
  BarberReview,
  BarberSchedule,
  BarberServiceItem,
  BookingSlot,
  ContactMessage,
  CustomerProfile,
  DayKey,
  Gender,
  SalonService,
  UserAccount,
  UserRole,
} from '../types/salon';
import {
  getBarberRatingStats,
  getBarberServices,
  sanitizeServiceMenu,
} from '../utils/barberServices';
import {
  auth,
  db,
  registerWithIdentifierPassword,
  sendAdminPasswordReset,
  signInWithGoogleAccount,
  signInWithIdentifierPassword,
  testConnection,
} from '../services/firebase';
import {
  getCachedAccessToken,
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
  getBrowserNotificationPermission,
  PushPermissionState,
  requestBrowserPushPermission,
  showForegroundBrowserNotification,
} from '../services/pushNotifications';
import {
  computeSlotBucketIds,
  createDefaultSchedule,
  formatTime12Hour,
  generateBookingId,
  generateId,
  makeSlotDocId,
  minutesToTime,
  timeToMinutes,
} from '../utils/schedule';

const PORTAL_INTENT_KEY = 'style_zone_portal_intent_v1';

interface ActionResult {
  ok: boolean;
  error?: string;
  appointment?: Appointment;
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) out[k] = v;
  });
  return out;
}

function isValidAvatarStr(url?: string): string | undefined {
  if (!url || !url.trim()) return undefined;
  return url.length <= 200000 ? url : undefined;
}

function makeSlotId(barberId: string, date: string, timeSlot: string): string {
  return makeSlotDocId(barberId, date, timeSlot);
}

function mapAppointmentDoc(id: string, d: Record<string, unknown>): Appointment {
  return {
    id: String(d.id || id),
    slotId: typeof d.slotId === 'string' ? d.slotId : undefined,
    slotIds: Array.isArray(d.slotIds)
      ? d.slotIds.filter((x): x is string => typeof x === 'string')
      : undefined,
    customerId: String(d.customerId || ''),
    customerName: String(d.customerName || ''),
    customerEmail: String(d.customerEmail || ''),
    customerPhone: String(d.customerPhone || ''),
    barberId: String(d.barberId || ''),
    barberName: String(d.barberName || ''),
    barberRateQar: Number(d.barberRateQar ?? 0),
    serviceId: String(d.serviceId || ''),
    serviceName: String(d.serviceName || ''),
    servicePrice: Number(d.servicePrice ?? 0),
    serviceDuration: Number(d.serviceDuration ?? 30),
    date: String(d.date || ''),
    timeSlot: String(d.timeSlot || ''),
    endTime: String(d.endTime || ''),
    notes: String(d.notes || ''),
    status: (d.status as AppointmentStatus) || 'pending',
    createdAt: toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt),
  };
}

function mapNotificationDoc(
  id: string,
  d: Record<string, unknown>,
  fallbackRecipientId: string,
  fallbackRole: UserRole
): AppNotification {
  return {
    id: String(d.id || id),
    recipientId: String(d.recipientId || fallbackRecipientId),
    recipientRole: (d.recipientRole as UserRole) || fallbackRole,
    title: String(d.title || ''),
    message: String(d.message || ''),
    appointmentId: typeof d.appointmentId === 'string' ? d.appointmentId : undefined,
    customerName: typeof d.customerName === 'string' ? d.customerName : undefined,
    barberName: typeof d.barberName === 'string' ? d.barberName : undefined,
    serviceName: typeof d.serviceName === 'string' ? d.serviceName : undefined,
    date: typeof d.date === 'string' ? d.date : undefined,
    timeSlot: typeof d.timeSlot === 'string' ? d.timeSlot : undefined,
    status: typeof d.status === 'string' ? d.status : undefined,
    isRead: Boolean(d.isRead),
    createdAt: toIso(d.createdAt),
  };
}

function getSavedIntent(): UserRole | null {
  try {
    const v = sessionStorage.getItem(PORTAL_INTENT_KEY);
    if (v === 'admin' || v === 'barber' || v === 'customer') return v;
    return null;
  } catch {
    return null;
  }
}

function saveIntent(role: UserRole | null): void {
  try {
    if (role) sessionStorage.setItem(PORTAL_INTENT_KEY, role);
    else sessionStorage.removeItem(PORTAL_INTENT_KEY);
  } catch {
    // ignore
  }
}

function mapPublicBarberDoc(id: string, d: Record<string, unknown>): BarberProfile {
  return {
    id: String(d.id || id),
    userId: String(d.userId || id),
    fullName: String(d.fullName || 'Barber'),
    email: '', // strictly never stored in barbers_public
    phone: String(d.phone || ''),
    gender: (d.gender as Gender) || 'Male',
    qid: '', // strictly never stored in barbers_public
    dateOfBirth: '', // strictly never stored in barbers_public
    nationality: '', // strictly never stored in barbers_public
    rateQar: Number(d.rateQar ?? 0),
    avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : undefined,
    portfolioImages: Array.isArray(d.portfolioImages)
      ? d.portfolioImages.filter((x): x is string => typeof x === 'string').slice(0, 6)
      : [],
    bio: String(d.bio || ''),
    yearsExperience: Number(d.yearsExperience ?? 0),
    skills: Array.isArray(d.skills)
      ? d.skills.filter((x): x is string => typeof x === 'string').slice(0, 15)
      : ['Haircut'],
    serviceMenu: Array.isArray(d.serviceMenu)
      ? sanitizeServiceMenu(d.serviceMenu as BarberServiceItem[])
      : undefined,
    position: String(d.position || 'Barber'),
    workingDays: Array.isArray(d.workingDays)
      ? (d.workingDays.filter((x): x is string => typeof x === 'string').slice(0, 7) as DayKey[])
      : ['monday', 'tuesday', 'thursday', 'friday', 'saturday'],
    approvalStatus: (d.approvalStatus as BarberProfile['approvalStatus']) || 'pending',
    profileCompleted: Boolean(d.profileCompleted),
    isActive: d.isActive !== false,
    rating: Number(d.rating ?? 0),
    reviewCount: Number(d.reviewCount ?? 0),
    createdAt: toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt),
  };
}

interface BarberPrivateData {
  email: string;
  qid: string;
  dateOfBirth: string;
  nationality: string;
  phone?: string;
  gender?: Gender;
  fullName?: string;
  rateQar?: number;
  approvalStatus?: BarberProfile['approvalStatus'];
  profileCompleted?: boolean;
}

function mapPrivateBarberDoc(d: Record<string, unknown>): BarberPrivateData {
  return {
    email: String(d.email || ''),
    qid: String(d.qid || ''),
    dateOfBirth: String(d.dateOfBirth || ''),
    nationality: String(d.nationality || ''),
    phone: typeof d.phone === 'string' ? d.phone : undefined,
    gender: (d.gender as Gender) || undefined,
    fullName: typeof d.fullName === 'string' ? d.fullName : undefined,
    rateQar: typeof d.rateQar === 'number' ? d.rateQar : undefined,
    approvalStatus: (d.approvalStatus as BarberProfile['approvalStatus']) || undefined,
    profileCompleted: typeof d.profileCompleted === 'boolean' ? d.profileCompleted : undefined,
  };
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

  authReady: boolean;
  cloudAdminConnected: boolean;
  cloudLoading: boolean;
  cloudError: string | null;

  users: UserAccount[];
  barbers: BarberProfile[];
  customers: CustomerProfile[];
  schedules: Record<string, BarberSchedule>;
  services: SalonService[];
  reviews: BarberReview[];
  appointments: Appointment[];
  bookedSlots: BookingSlot[];
  notifications: AppNotification[];
  contactMessages: ContactMessage[];
  currentUser: UserAccount | null;
  currentBarber: BarberProfile | null;
  currentCustomer: CustomerProfile | null;
  notificationPermission: PushPermissionState;
  enableBrowserNotifications: () => Promise<{ ok: boolean; note?: string }>;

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
  loginCustomerWithCredentials: (
    identifier: string,
    password: string
  ) => Promise<ActionResult>;
  registerCustomerWithCredentials: (input: {
    fullName: string;
    identifier: string;
    phone?: string;
    gender: Gender;
    password: string;
  }) => Promise<ActionResult>;
  loginCustomerWithGoogle: (prefill?: {
    fullName?: string;
    phone?: string;
    gender?: Gender;
  }) => Promise<ActionResult>;
  loginBarberWithCredentials: (
    identifier: string,
    password: string
  ) => Promise<ActionResult>;
  registerBarberWithCredentials: (input: {
    fullName: string;
    identifier: string;
    phone?: string;
    password: string;
  }) => Promise<ActionResult>;
  loginBarberWithGoogle: (prefill?: {
    fullName?: string;
    phone?: string;
  }) => Promise<ActionResult>;
  loginAdminPassword: (email: string, password: string) => Promise<ActionResult>;
  requestAdminPasswordReset: (email: string) => Promise<ActionResult>;
  loginAdminWithGoogle: () => Promise<ActionResult>;
  logout: () => void;

  // Profile actions
  updateCustomerProfile: (updates: {
    fullName: string;
    phone: string;
    gender?: Gender;
    avatarUrl?: string;
  }) => Promise<ActionResult>;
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
    serviceMenu?: BarberServiceItem[];
    position: string;
    workingDays: DayKey[];
    completeOnboarding?: boolean;
  }) => Promise<ActionResult>;

  // Schedule actions
  saveBarberSchedule: (schedule: BarberSchedule) => Promise<ActionResult>;

  // Appointment actions
  bookAppointment: (input: {
    barberId: string;
    serviceId: string;
    date: string;
    timeSlot: string;
    customerName: string;
    customerPhone: string;
    notes?: string;
  }) => Promise<ActionResult>;
  updateAppointmentStatus: (
    appointmentId: string,
    status: AppointmentStatus
  ) => Promise<ActionResult>;
  rescheduleAppointment: (
    appointmentId: string,
    newDate: string,
    newTimeSlot: string
  ) => Promise<ActionResult>;

  // Barber-owned "My Services" actions
  addBarberService: (
    service: Omit<SalonService, 'id' | 'barberId' | 'barberName' | 'createdAt' | 'updatedAt'>
  ) => Promise<ActionResult>;
  updateBarberService: (
    id: string,
    updates: Partial<Omit<SalonService, 'id' | 'barberId' | 'barberName' | 'createdAt' | 'updatedAt'>>
  ) => Promise<ActionResult>;
  deleteBarberService: (id: string) => Promise<ActionResult>;

  // Customer Ratings & Reviews
  submitReview: (input: {
    appointmentId: string;
    rating: number;
    comment: string;
  }) => Promise<ActionResult>;

  // Admin actions
  setBarberApproval: (
    barberId: string,
    status: 'approved' | 'rejected'
  ) => Promise<ActionResult>;
  toggleBarberActive: (barberId: string) => Promise<ActionResult>;
  addService: (
    service: Omit<SalonService, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<ActionResult>;
  updateService: (
    id: string,
    updates: Partial<Omit<SalonService, 'id' | 'createdAt' | 'updatedAt'>>
  ) => Promise<ActionResult>;
  deleteService: (id: string) => Promise<ActionResult>;
  seedStarterServices: () => Promise<ActionResult>;

  // Notifications & Contact
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  submitContactMessage: (input: Omit<ContactMessage, 'id' | 'createdAt'>) => Promise<void>;

  // Toast feedback
  toast: { message: string; tone: 'success' | 'error' } | null;
  showToast: (message: string, tone?: 'success' | 'error') => void;
  clearToast: () => void;
}

const SalonContext = createContext<SalonContextValue | null>(null);

export const SalonProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [route, setRoute] = useState<AppRoute>('home');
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

  // Firebase Auth & Sheets state (token kept STRICTLY in memory)
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [barberDraftPrefill, setBarberDraftPrefill] = useState<{
    fullName?: string;
    phone?: string;
  }>({});
  const [activeRole, setActiveRole] = useState<UserRole | null>(() => getSavedIntent());
  const [isAdminDocVerified, setIsAdminDocVerified] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [sheetsAccessToken, setSheetsAccessToken] = useState<string | null>(null);

  // Live Firestore collections
  const [publicBarbers, setPublicBarbers] = useState<BarberProfile[]>([]);
  const [adminPublicBarbers, setAdminPublicBarbers] = useState<BarberProfile[]>([]);
  const [privateBarberMap, setPrivateBarberMap] = useState<Record<string, BarberPrivateData>>({});
  const [ownPublicBarber, setOwnPublicBarber] = useState<BarberProfile | null>(null);
  const [ownPrivateBarber, setOwnPrivateBarber] = useState<BarberPrivateData | null>(null);
  const [ownCustomer, setOwnCustomer] = useState<CustomerProfile | null>(null);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [schedules, setSchedules] = useState<Record<string, BarberSchedule>>({});
  const [services, setServices] = useState<SalonService[]>([]);
  const [reviews, setReviews] = useState<BarberReview[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [bookedSlots, setBookedSlots] = useState<BookingSlot[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<PushPermissionState>(
    () => getBrowserNotificationPermission()
  );
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifHydratedRef = useRef(false);

  // Google Sheets link metadata (from settings/salon for Admin)
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(null);
  const [spreadsheetTitle, setSpreadsheetTitle] = useState<string | null>(null);
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const checkIsAdminUser = async (user: User): Promise<boolean> => {
    if (user.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified) {
      return true;
    }
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      return adminSnap.exists();
    } catch {
      return false;
    }
  };

  const isVerifiedAdminUser = Boolean(
    firebaseUser &&
      ((firebaseUser.email?.toLowerCase() === ADMIN_EMAIL && firebaseUser.emailVerified) ||
        isAdminDocVerified)
  );
  const cloudAdminConnected = isVerifiedAdminUser && activeRole === 'admin';

  // Boot Firestore connection check
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener & in-memory Google Sheets token sync
  useEffect(() => {
    const unsubSheets = initGoogleAuth((_user, token) => {
      setSheetsAccessToken(token);
    });
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setSheetsAccessToken(getCachedAccessToken());
      if (!user) {
        setIsAdminDocVerified(false);
        setActiveRole(null);
        saveIntent(null);
        setOwnPublicBarber(null);
        setOwnPrivateBarber(null);
        setOwnCustomer(null);
        setAdminPublicBarbers([]);
        setPrivateBarberMap({});
        setCustomers([]);
        setAppointments([]);
        setNotifications([]);
        setContactMessages([]);
        seenNotifIdsRef.current = new Set();
        notifHydratedRef.current = false;
        setCloudLoading(false);
        setCloudError(null);
        setAuthReady(true);
        return;
      }

      const adminOk = await checkIsAdminUser(user);
      setIsAdminDocVerified(adminOk);

      // Restore role cleanly if user refreshed the page (never grant 'admin' without verification)
      const intent = getSavedIntent();
      if (intent === 'admin') {
        if (adminOk) {
          setActiveRole('admin');
        } else {
          try {
            const bSnap = await getDoc(doc(db, 'barbers_private', user.uid));
            const fallbackRole: UserRole = bSnap.exists() ? 'barber' : 'customer';
            setActiveRole(fallbackRole);
            saveIntent(fallbackRole);
          } catch {
            setActiveRole('customer');
            saveIntent('customer');
          }
        }
      } else if (intent === 'barber' || intent === 'customer') {
        setActiveRole(intent);
      } else if (adminOk) {
        setActiveRole('admin');
        saveIntent('admin');
      } else {
        try {
          const bSnap = await getDoc(doc(db, 'barbers_private', user.uid));
          if (bSnap.exists()) {
            setActiveRole('barber');
            saveIntent('barber');
          } else {
            setActiveRole('customer');
            saveIntent('customer');
          }
        } catch {
          setActiveRole('customer');
          saveIntent('customer');
        }
      }
      setAuthReady(true);
    });
    return () => {
      unsubSheets();
      unsubAuth();
    };
  }, []);

  // Auto-toast expiry
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // --- Public live listeners (work on Homepage even before sign-in) ---
  useEffect(() => {
    const unsubServices = onSnapshot(
      query(collection(db, 'services'), limit(200)),
      (snap) => {
        const list: SalonService[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            barberId: typeof d.barberId === 'string' ? d.barberId : undefined,
            barberName: typeof d.barberName === 'string' ? d.barberName : undefined,
            name: String(d.name || ''),
            description: String(d.description || ''),
            price: Number(d.price ?? 0),
            durationMinutes: Number(d.durationMinutes ?? 30),
            imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
            category: String(d.category || 'Hair'),
            isActive: d.isActive !== false,
            createdAt: toIso(d.createdAt),
            updatedAt: toIso(d.updatedAt),
          };
        });
        list.sort((a, b) => a.price - b.price);
        setServices(list);
      },
      (err) => {
        console.error('Services listener error:', err);
      }
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), limit(300)),
      (snap) => {
        const list: BarberReview[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            appointmentId: String(d.appointmentId || docSnap.id),
            barberId: String(d.barberId || ''),
            customerId: String(d.customerId || ''),
            customerName: String(d.customerName || 'Customer'),
            serviceName: String(d.serviceName || ''),
            rating: Number(d.rating ?? 0),
            comment: String(d.comment || ''),
            createdAt: toIso(d.createdAt),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setReviews(list);
      },
      (err) => {
        console.error('Reviews listener error:', err);
      }
    );

    const unsubSchedules = onSnapshot(
      query(collection(db, 'schedules'), limit(100)),
      (snap) => {
        const map: Record<string, BarberSchedule> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const bId = String(d.barberId || docSnap.id);
          map[bId] = {
            barberId: bId,
            slotDurationMinutes: (d.slotDurationMinutes as 30 | 45 | 60) || 45,
            bufferMinutes: (d.bufferMinutes as 0 | 5 | 10 | 15) || 0,
            emailNotifications: d.emailNotifications !== false,
            days: (d.days as BarberSchedule['days']) || createDefaultSchedule(bId).days,
            updatedAt: toIso(d.updatedAt),
          };
        });
        setSchedules(map);
      },
      (err) => {
        console.error('Schedules listener error:', err);
      }
    );

    const unsubApprovedBarbers = onSnapshot(
      query(
        collection(db, 'barbers_public'),
        where('approvalStatus', '==', 'approved'),
        limit(100)
      ),
      (snap) => {
        const list = snap.docs.map((docSnap) => mapPublicBarberDoc(docSnap.id, docSnap.data()));
        list.sort((a, b) => a.fullName.localeCompare(b.fullName));
        setPublicBarbers(list);
      },
      (err) => {
        console.error('Approved barbers listener error:', err);
      }
    );

    const unsubSlots = onSnapshot(
      query(collection(db, 'booking_slots'), where('active', '==', true), limit(500)),
      (snap) => {
        const list: BookingSlot[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            slotId: String(d.slotId || docSnap.id),
            barberId: String(d.barberId || ''),
            barberOwnerId: String(d.barberOwnerId || d.barberId || ''),
            ownerId: String(d.ownerId || ''),
            appointmentId: String(d.appointmentId || ''),
            date: String(d.date || ''),
            timeSlot: String(d.timeSlot || ''),
            endTime: typeof d.endTime === 'string' ? d.endTime : undefined,
            durationMinutes:
              typeof d.durationMinutes === 'number' ? d.durationMinutes : undefined,
            active: d.active !== false,
          };
        });
        setBookedSlots(list);
      },
      (err) => {
        console.error('Booking slots listener error:', err);
      }
    );

    return () => {
      unsubServices();
      unsubReviews();
      unsubSchedules();
      unsubApprovedBarbers();
      unsubSlots();
    };
  }, []);

  // --- Role-scoped live listeners ---
  useEffect(() => {
    if (!authReady || !firebaseUser || !activeRole) return;
    const uid = firebaseUser.uid;
    const unsubs: (() => void)[] = [];

    if (activeRole === 'admin' && isVerifiedAdminUser) {
      setCloudLoading(true);
      setCloudError(null);
      const pendingKeys = new Set([
        'barbers_public',
        'barbers_private',
        'customers',
        'appointments',
      ]);
      const markDone = (key: string) => {
        pendingKeys.delete(key);
        if (pendingKeys.size === 0) setCloudLoading(false);
      };
      const recordAdminError = (colName: string, err: unknown) => {
        const msg =
          err instanceof Error ? err.message : 'Unable to read from Firestore.';
        console.error(`Admin listener error (${colName}):`, err);
        setCloudError(`Firestore error while loading ${colName}: ${msg}`);
        markDone(colName);
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'barbers_public'), limit(200)),
          (snap) => {
            setAdminPublicBarbers(
              snap.docs.map((d) => mapPublicBarberDoc(d.id, d.data()))
            );
            markDone('barbers_public');
          },
          (err) => recordAdminError('barbers_public', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'barbers_private'), limit(200)),
          (snap) => {
            const map: Record<string, BarberPrivateData> = {};
            snap.docs.forEach((d) => {
              map[d.id] = mapPrivateBarberDoc(d.data());
            });
            setPrivateBarberMap(map);
            markDone('barbers_private');
          },
          (err) => recordAdminError('barbers_private', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'customers'), limit(300)),
          (snap) => {
            const list: CustomerProfile[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: String(d.id || docSnap.id),
                userId: String(d.userId || docSnap.id),
                fullName: String(d.fullName || 'Customer'),
                email: String(d.email || ''),
                phone: String(d.phone || ''),
                gender: (d.gender as Gender) || 'Male',
                avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : undefined,
                createdAt: toIso(d.createdAt),
                updatedAt: toIso(d.updatedAt),
              };
            });
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setCustomers(list);
            markDone('customers');
          },
          (err) => recordAdminError('customers', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'appointments'), limit(300)),
          (snap) => {
            const list = snap.docs.map((docSnap) =>
              mapAppointmentDoc(docSnap.id, docSnap.data())
            );
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAppointments(list);
            markDone('appointments');
          },
          (err) => recordAdminError('appointments', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'notifications'), limit(200)),
          (snap) => {
            const list = snap.docs.map((docSnap) =>
              mapNotificationDoc(docSnap.id, docSnap.data(), 'admin-owner', 'admin')
            );
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            if (notifHydratedRef.current) {
              list.forEach((n) => {
                if (
                  n.recipientRole === 'admin' &&
                  !n.isRead &&
                  !seenNotifIdsRef.current.has(n.id)
                ) {
                  showForegroundBrowserNotification(n.title, n.message);
                }
              });
            }
            list.forEach((n) => seenNotifIdsRef.current.add(n.id));
            notifHydratedRef.current = true;
            setNotifications(list);
          },
          (err) => console.error('Admin notifications listener error:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'contact_messages'), limit(100)),
          (snap) => {
            const list: ContactMessage[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: String(d.id || docSnap.id),
                name: String(d.name || ''),
                email: String(d.email || ''),
                phone: String(d.phone || ''),
                subject: String(d.subject || ''),
                message: String(d.message || ''),
                createdAt: toIso(d.createdAt),
              };
            });
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setContactMessages(list);
          },
          (err) => console.error('Contact messages listener error:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'settings', 'salon'),
          (docSnap) => {
            if (docSnap.exists()) {
              const d = docSnap.data();
              setSpreadsheetId(typeof d.spreadsheetId === 'string' ? d.spreadsheetId : null);
              setSpreadsheetTitle(
                typeof d.spreadsheetTitle === 'string' ? d.spreadsheetTitle : null
              );
              setSpreadsheetUrl(typeof d.spreadsheetUrl === 'string' ? d.spreadsheetUrl : null);
              setLastSyncedAt(typeof d.lastSyncedAt === 'string' ? d.lastSyncedAt : null);
            }
          },
          (err) => {
            console.error('Settings listener error:', err);
          }
        )
      );
    } else if (activeRole === 'barber') {
      unsubs.push(
        onSnapshot(
          doc(db, 'barbers_public', uid),
          (docSnap) => {
            if (docSnap.exists()) {
              setOwnPublicBarber(mapPublicBarberDoc(docSnap.id, docSnap.data()));
            } else {
              setOwnPublicBarber(null);
            }
          },
          (err) => console.error('Own public barber listener error:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'barbers_private', uid),
          (docSnap) => {
            if (docSnap.exists()) {
              setOwnPrivateBarber(mapPrivateBarberDoc(docSnap.data()));
            } else {
              setOwnPrivateBarber(null);
            }
          },
          (err) => console.error('Own private barber listener error:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'appointments'), where('barberId', '==', uid), limit(200)),
          (snap) => {
            const list = snap.docs.map((docSnap) =>
              mapAppointmentDoc(docSnap.id, docSnap.data())
            );
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAppointments(list);
          },
          (err) => console.error('Barber appointments error:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'notifications'),
            where('recipientId', '==', uid),
            limit(100)
          ),
          (snap) => {
            const list = snap.docs.map((docSnap) =>
              mapNotificationDoc(docSnap.id, docSnap.data(), uid, 'barber')
            );
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            if (notifHydratedRef.current) {
              list.forEach((n) => {
                if (!n.isRead && !seenNotifIdsRef.current.has(n.id)) {
                  showForegroundBrowserNotification(n.title, n.message);
                }
              });
            }
            list.forEach((n) => seenNotifIdsRef.current.add(n.id));
            notifHydratedRef.current = true;
            setNotifications(list);
          },
          (err) => console.error('Barber notifications error:', err)
        )
      );
    } else if (activeRole === 'customer') {
      unsubs.push(
        onSnapshot(
          doc(db, 'customers', uid),
          (docSnap) => {
            if (docSnap.exists()) {
              const d = docSnap.data();
              setOwnCustomer({
                id: String(d.id || docSnap.id),
                userId: String(d.userId || uid),
                fullName: String(d.fullName || firebaseUser.displayName || 'Customer'),
                email: String(d.email || firebaseUser.email || ''),
                phone: String(d.phone || ''),
                gender: (d.gender as Gender) || 'Male',
                avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : undefined,
                createdAt: toIso(d.createdAt),
                updatedAt: toIso(d.updatedAt),
              });
            } else {
              setOwnCustomer(null);
            }
          },
          (err) => console.error('Customer profile error:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'appointments'), where('customerId', '==', uid), limit(200)),
          (snap) => {
            const list = snap.docs.map((docSnap) =>
              mapAppointmentDoc(docSnap.id, docSnap.data())
            );
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAppointments(list);
          },
          (err) => console.error('Customer appointments error:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'notifications'),
            where('recipientId', '==', uid),
            limit(100)
          ),
          (snap) => {
            const list = snap.docs.map((docSnap) =>
              mapNotificationDoc(docSnap.id, docSnap.data(), uid, 'customer')
            );
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            if (notifHydratedRef.current) {
              list.forEach((n) => {
                if (!n.isRead && !seenNotifIdsRef.current.has(n.id)) {
                  showForegroundBrowserNotification(n.title, n.message);
                }
              });
            }
            list.forEach((n) => seenNotifIdsRef.current.add(n.id));
            notifHydratedRef.current = true;
            setNotifications(list);
          },
          (err) => console.error('Customer notifications error:', err)
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, firebaseUser, activeRole, isVerifiedAdminUser]);

  // --- Merged views (STRICT PRIVACY: customers only ever see publicBarbers!) ---
  // Ratings & reviewCount are strictly calculated from REAL /reviews documents.
  const barbers = useMemo<BarberProfile[]>(() => {
    const attachRealStats = (pub: BarberProfile): BarberProfile => {
      const stats = getBarberRatingStats(pub.id, reviews);
      return {
        ...pub,
        rating: stats.average,
        reviewCount: stats.count,
      };
    };
    if (cloudAdminConnected) {
      const merged = adminPublicBarbers.map((pub) => {
        const priv = privateBarberMap[pub.id];
        const withStats = attachRealStats(pub);
        if (!priv) return withStats;
        return {
          ...withStats,
          email: priv.email,
          qid: priv.qid,
          dateOfBirth: priv.dateOfBirth,
          nationality: priv.nationality,
        };
      });
      merged.sort((a, b) => {
        if (a.approvalStatus === 'pending' && b.approvalStatus !== 'pending') return -1;
        if (b.approvalStatus === 'pending' && a.approvalStatus !== 'pending') return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
      return merged;
    }
    return publicBarbers.map(attachRealStats);
  }, [cloudAdminConnected, adminPublicBarbers, privateBarberMap, publicBarbers, reviews]);

  const currentBarber = useMemo<BarberProfile | null>(() => {
    if (activeRole !== 'barber' || !firebaseUser) return null;
    if (ownPublicBarber) {
      return {
        ...ownPublicBarber,
        email: ownPrivateBarber?.email || firebaseUser.email || '',
        qid: ownPrivateBarber?.qid || '',
        dateOfBirth: ownPrivateBarber?.dateOfBirth || '',
        nationality: ownPrivateBarber?.nationality || '',
      };
    }
    // Temporary onboarding draft object before first Firestore save
    const now = new Date().toISOString();
    return {
      id: firebaseUser.uid,
      userId: firebaseUser.uid,
      fullName: barberDraftPrefill.fullName || firebaseUser.displayName || '',
      email: firebaseUser.email || '',
      phone: barberDraftPrefill.phone || '',
      gender: 'Male',
      qid: '',
      dateOfBirth: '',
      nationality: 'Bangladeshi',
      rateQar: 45,
      avatarUrl: firebaseUser.photoURL || undefined,
      portfolioImages: [],
      bio: '',
      yearsExperience: 2,
      skills: ['Haircut', 'Beard Trim'],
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
  }, [activeRole, firebaseUser, ownPublicBarber, ownPrivateBarber, barberDraftPrefill]);

  const currentCustomer = useMemo<CustomerProfile | null>(() => {
    if (activeRole !== 'customer' || !firebaseUser) return null;
    if (ownCustomer) return ownCustomer;
    const now = new Date().toISOString();
    return {
      id: firebaseUser.uid,
      userId: firebaseUser.uid,
      fullName: firebaseUser.displayName || 'Customer',
      email: firebaseUser.email || '',
      phone: '',
      gender: 'Male',
      avatarUrl: firebaseUser.photoURL || undefined,
      createdAt: now,
      updatedAt: now,
    };
  }, [activeRole, firebaseUser, ownCustomer]);

  const currentUser = useMemo<UserAccount | null>(() => {
    if (!firebaseUser || !activeRole) return null;
    if (activeRole === 'admin' && isVerifiedAdminUser) {
      return {
        id: firebaseUser.uid,
        email: firebaseUser.email || ADMIN_EMAIL,
        role: 'admin',
        fullName: firebaseUser.displayName || 'Noyon (Admin)',
        phone: '+974 5000 0100',
        gender: 'Male',
        avatarUrl: firebaseUser.photoURL || undefined,
        authProvider: firebaseUser.providerData.some((p) => p.providerId === 'google.com')
          ? 'google'
          : 'email',
        createdAt: new Date().toISOString(),
      };
    }
    if (activeRole === 'barber') {
      return {
        id: firebaseUser.uid,
        email: firebaseUser.email || '',
        role: 'barber',
        fullName: currentBarber?.fullName || firebaseUser.displayName || 'Barber',
        phone: currentBarber?.phone || '',
        gender: currentBarber?.gender || 'Male',
        avatarUrl: currentBarber?.avatarUrl || firebaseUser.photoURL || undefined,
        authProvider: firebaseUser.providerData.some((p) => p.providerId === 'google.com')
          ? 'google'
          : 'email',
        createdAt: currentBarber?.createdAt || new Date().toISOString(),
      };
    }
    if (activeRole === 'customer') {
      return {
        id: firebaseUser.uid,
        email: firebaseUser.email || '',
        role: 'customer',
        fullName: currentCustomer?.fullName || firebaseUser.displayName || 'Customer',
        phone: currentCustomer?.phone || '',
        gender: currentCustomer?.gender || 'Male',
        avatarUrl: currentCustomer?.avatarUrl || firebaseUser.photoURL || undefined,
        authProvider: firebaseUser.providerData.some((p) => p.providerId === 'google.com')
          ? 'google'
          : 'email',
        createdAt: currentCustomer?.createdAt || new Date().toISOString(),
      };
    }
    return null;
  }, [firebaseUser, activeRole, isVerifiedAdminUser, currentBarber, currentCustomer]);

  // Display services (fallback to starter services only on public Homepage read if DB empty)
  const effectiveServices = services;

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
  const saveSheetMeta = async (meta: {
    spreadsheetId: string;
    spreadsheetTitle: string;
    spreadsheetUrl: string;
    lastSyncedAt?: string;
  }) => {
    if (!cloudAdminConnected) return;
    try {
      await setDoc(
        doc(db, 'settings', 'salon'),
        stripUndefined({
          spreadsheetId: meta.spreadsheetId,
          spreadsheetTitle: meta.spreadsheetTitle,
          spreadsheetUrl: meta.spreadsheetUrl,
          lastSyncedAt: meta.lastSyncedAt || lastSyncedAt || undefined,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );
    } catch (err) {
      console.error('Could not save sheet metadata:', err);
    }
  };

  const connectGoogleSheetsAuth = async (): Promise<ActionResult> => {
    try {
      const { user, accessToken } = await signInWithGoogleSheets();
      setSheetsAccessToken(accessToken);
      const adminOk = await checkIsAdminUser(user);
      setIsAdminDocVerified(adminOk);
      if (adminOk) {
        setActiveRole('admin');
        saveIntent('admin');
      }
      showToast(`Connected Google Sheets as ${user.email}.`);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.';
      return { ok: false, error: msg };
    }
  };

  const loginAdminWithGoogle = async (): Promise<ActionResult> => {
    try {
      const { user, accessToken } = await signInWithGoogleSheets();
      const adminOk = await checkIsAdminUser(user);
      if (!adminOk) {
        await signOutGoogle().catch(() => {});
        setIsAdminDocVerified(false);
        return {
          ok: false,
          error: `Access denied. Only authorized admin accounts (owner: ${ADMIN_EMAIL} or accounts registered in /admins) can access the Admin Dashboard.`,
        };
      }
      setIsAdminDocVerified(true);
      setSheetsAccessToken(accessToken);
      setActiveRole('admin');
      saveIntent('admin');
      closeAuthModal();
      setRoute('admin');
      showToast(`Signed in as Admin (${user.email}). Live Firestore connected.`);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.';
      return { ok: false, error: msg };
    }
  };

  const createAndLinkSpreadsheet = async (title?: string): Promise<ActionResult> => {
    if (!sheetsAccessToken) {
      return { ok: false, error: 'Please sign in with Google first to connect Sheets.' };
    }
    try {
      const created = await createSalonSpreadsheet(
        sheetsAccessToken,
        title || 'STYLE ZONE SALOON — Master Data'
      );
      const syncRes = await syncSalonDataToSheets({
        spreadsheetId: created.spreadsheetId,
        accessToken: sheetsAccessToken,
        barbers,
        schedules,
        customers,
        appointments,
      });
      setSpreadsheetId(created.spreadsheetId);
      setSpreadsheetTitle(created.title);
      setSpreadsheetUrl(created.spreadsheetUrl);
      setLastSyncedAt(syncRes.syncedAt);
      await saveSheetMeta({
        spreadsheetId: created.spreadsheetId,
        spreadsheetTitle: created.title,
        spreadsheetUrl: created.spreadsheetUrl,
        lastSyncedAt: syncRes.syncedAt,
      });
      showToast(
        `Created "${created.title}" & synced ${syncRes.barbersCount} barbers, ${syncRes.customersCount} customers, ${syncRes.bookingsCount} bookings.`
      );
      return { ok: true };
    } catch (err) {
      if (err instanceof SheetsAuthError) setSheetsAccessToken(null);
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not create Google Sheet.',
      };
    }
  };

  const linkExistingSpreadsheet = async (rawId: string): Promise<ActionResult> => {
    if (!sheetsAccessToken) {
      return { ok: false, error: 'Please sign in with Google first.' };
    }
    const idClean = rawId.trim();
    const urlMatch = idClean.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const extractedId = urlMatch ? urlMatch[1] : idClean;
    if (!extractedId || extractedId.length < 15) {
      return { ok: false, error: 'Paste a valid Google Sheet URL or Spreadsheet ID.' };
    }
    try {
      const meta = await getSpreadsheetMetadata(extractedId, sheetsAccessToken);
      setSpreadsheetId(meta.spreadsheetId);
      setSpreadsheetTitle(meta.title);
      setSpreadsheetUrl(meta.spreadsheetUrl);
      await saveSheetMeta({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
      });
      showToast(`Linked Google Sheet "${meta.title}".`);
      return { ok: true };
    } catch (err) {
      if (err instanceof SheetsAuthError) setSheetsAccessToken(null);
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not access that Google Sheet.',
      };
    }
  };

  const syncNowToGoogleSheets = async (): Promise<ActionResult> => {
    if (!sheetsAccessToken) {
      return { ok: false, error: 'Google session expired. Click Sign in with Google again.' };
    }
    if (!spreadsheetId) {
      return { ok: false, error: 'Create or link a Google Sheet first.' };
    }
    try {
      const syncRes = await syncSalonDataToSheets({
        spreadsheetId,
        accessToken: sheetsAccessToken,
        barbers,
        schedules,
        customers,
        appointments,
      });
      setLastSyncedAt(syncRes.syncedAt);
      if (spreadsheetTitle && spreadsheetUrl) {
        await saveSheetMeta({
          spreadsheetId,
          spreadsheetTitle,
          spreadsheetUrl,
          lastSyncedAt: syncRes.syncedAt,
        });
      }
      showToast(
        `Synced ${syncRes.barbersCount} barbers, ${syncRes.customersCount} customers, and ${syncRes.bookingsCount} bookings to Google Sheets.`
      );
      return { ok: true };
    } catch (err) {
      if (err instanceof SheetsAuthError) setSheetsAccessToken(null);
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Google Sheets sync failed.',
      };
    }
  };

  // --- Phone Number / Gmail + Password Auth for Customers ---
  const loginCustomerWithCredentials = async (
    identifier: string,
    password: string
  ): Promise<ActionResult> => {
    try {
      const user = await signInWithIdentifierPassword(identifier, password);
      setActiveRole('customer');
      saveIntent('customer');
      closeAuthModal();
      setRoute('customer');
      showToast(`Welcome back, ${user.displayName || 'Customer'}!`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Sign-in failed.',
      };
    }
  };

  const registerCustomerWithCredentials: SalonContextValue['registerCustomerWithCredentials'] =
    async ({ fullName, identifier, phone, gender, password }) => {
      if (!fullName.trim()) {
        return { ok: false, error: 'Enter your full name.' };
      }
      try {
        const reg = await registerWithIdentifierPassword(
          identifier,
          password,
          fullName.trim()
        );
        setActiveRole('customer');
        saveIntent('customer');

        const realPhone = reg.isPhone ? reg.displayPhone : (phone?.trim() || '');
        await setDoc(doc(db, 'customers', reg.user.uid), {
          id: reg.user.uid,
          userId: reg.user.uid,
          fullName: fullName.trim().slice(0, 100),
          email: reg.displayEmail.slice(0, 160),
          phone: realPhone.slice(0, 40),
          gender,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        closeAuthModal();
        setRoute('customer');
        showToast(`Account created! Welcome, ${fullName.trim()}.`);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not create account.',
        };
      }
    };

  // --- Real Google Sign-In for Customers ---
  const loginCustomerWithGoogle = async (prefill?: {
    fullName?: string;
    phone?: string;
    gender?: Gender;
  }): Promise<ActionResult> => {
    try {
      const user = await signInWithGoogleAccount();
      setActiveRole('customer');
      saveIntent('customer');

      const custRef = doc(db, 'customers', user.uid);
      const snap = await getDoc(custRef);
      if (!snap.exists()) {
        const avatar = isValidAvatarStr(user.photoURL || undefined);
        await setDoc(
          custRef,
          stripUndefined({
            id: user.uid,
            userId: user.uid,
            fullName: (prefill?.fullName?.trim() || user.displayName || 'Customer').slice(0, 100),
            email: (user.email || '').slice(0, 160),
            phone: (prefill?.phone?.trim() || '').slice(0, 40),
            gender: prefill?.gender || 'Male',
            avatarUrl: avatar,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }

      closeAuthModal();
      setRoute('customer');
      showToast(`Welcome, ${prefill?.fullName?.trim() || user.displayName || 'Customer'}!`);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.';
      return { ok: false, error: msg };
    }
  };

  // --- Phone Number / Gmail + Password Auth for Barbers ---
  const loginBarberWithCredentials = async (
    identifier: string,
    password: string
  ): Promise<ActionResult> => {
    try {
      const user = await signInWithIdentifierPassword(identifier, password);
      setActiveRole('barber');
      saveIntent('barber');

      const privSnap = await getDoc(doc(db, 'barbers_private', user.uid));
      closeAuthModal();
      if (!privSnap.exists() || !privSnap.data()?.profileCompleted) {
        setRoute('barber-onboarding');
        showToast('Complete your barber details and submit for Admin approval.');
      } else {
        setRoute('barber');
        showToast(`Welcome back, ${privSnap.data().fullName || user.displayName || 'Barber'}.`);
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Barber sign-in failed.',
      };
    }
  };

  const registerBarberWithCredentials: SalonContextValue['registerBarberWithCredentials'] =
    async ({ fullName, identifier, phone, password }) => {
      if (!fullName.trim()) {
        return { ok: false, error: 'Enter your full name.' };
      }
      try {
        const reg = await registerWithIdentifierPassword(
          identifier,
          password,
          fullName.trim()
        );
        setActiveRole('barber');
        saveIntent('barber');
        setBarberDraftPrefill({
          fullName: fullName.trim(),
          phone: reg.isPhone ? reg.displayPhone : (phone?.trim() || ''),
        });
        closeAuthModal();
        setRoute('barber-onboarding');
        showToast('Account created! Now complete your details & submit for Admin approval.');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not create barber account.',
        };
      }
    };

  // --- Real Google Sign-In for Barbers ---
  const loginBarberWithGoogle = async (prefill?: {
    fullName?: string;
    phone?: string;
  }): Promise<ActionResult> => {
    try {
      const user = await signInWithGoogleAccount();
      setActiveRole('barber');
      saveIntent('barber');

      const privSnap = await getDoc(doc(db, 'barbers_private', user.uid));
      closeAuthModal();
      if (!privSnap.exists() || !privSnap.data()?.profileCompleted) {
        setBarberDraftPrefill({
          fullName: prefill?.fullName?.trim() || user.displayName || '',
          phone: prefill?.phone?.trim() || '',
        });
        setRoute('barber-onboarding');
        showToast('Complete your barber details and submit for Admin approval.');
      } else {
        setRoute('barber');
        showToast(`Welcome back, ${privSnap.data().fullName || user.displayName || 'Barber'}.`);
      }
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.';
      return { ok: false, error: msg };
    }
  };

  // --- Real Firebase Auth Email/Password Sign-In for Authorized Admins ONLY ---
  const loginAdminPassword = async (
    emailRaw: string,
    password: string
  ): Promise<ActionResult> => {
    const email = emailRaw.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return { ok: false, error: 'Enter a valid admin email address.' };
    }
    try {
      const user = await signInWithIdentifierPassword(email, password, true);
      const adminOk = await checkIsAdminUser(user);
      if (!adminOk) {
        await signOutGoogle().catch(() => {});
        setIsAdminDocVerified(false);
        return {
          ok: false,
          error:
            user.email?.toLowerCase() === ADMIN_EMAIL && !user.emailVerified
              ? 'Email is not verified in Firebase yet. Sign in with Google as owner or add this user UID to the Firestore /admins collection.'
              : `Access denied. Only authorized admin accounts (${ADMIN_EMAIL} or /admins/{uid}) can access the Admin Dashboard.`,
        };
      }
      setIsAdminDocVerified(true);
      setActiveRole('admin');
      saveIntent('admin');
      closeAuthModal();
      setRoute('admin');
      showToast(`Signed in as Admin (${user.email}). Live Firestore connected.`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Admin sign-in failed.',
      };
    }
  };

  const requestAdminPasswordReset = async (emailRaw: string): Promise<ActionResult> => {
    const email = emailRaw.trim().toLowerCase();
    if (email !== ADMIN_EMAIL) {
      return {
        ok: false,
        error: `Password reset is restricted to the authorized owner email (${ADMIN_EMAIL}).`,
      };
    }
    try {
      await sendAdminPasswordReset(email);
      showToast(`Password reset link sent to ${email}.`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Could not send password reset email.',
      };
    }
  };

  const logout = () => {
    setIsAdminDocVerified(false);
    setActiveRole(null);
    saveIntent(null);
    setPreselectedBarberId(null);
    setPreselectedServiceId(null);
    setCloudError(null);
    setCloudLoading(false);
    setRoute('home');
    void signOutGoogle().catch(() => {});
    showToast('You have been signed out.');
  };

  // --- Customer Profile Update ---
  const updateCustomerProfile: SalonContextValue['updateCustomerProfile'] = async (
    updates
  ) => {
    if (!firebaseUser || activeRole !== 'customer') {
      return { ok: false, error: 'Please sign in with Google as a Customer.' };
    }
    const uid = firebaseUser.uid;
    const path = `customers/${uid}`;
    try {
      const ref = doc(db, 'customers', uid);
      const snap = await getDoc(ref);
      const avatar = isValidAvatarStr(updates.avatarUrl);
      if (!snap.exists()) {
        await setDoc(
          ref,
          stripUndefined({
            id: uid,
            userId: uid,
            fullName: updates.fullName.trim().slice(0, 100) || firebaseUser.displayName || 'Customer',
            email: (firebaseUser.email || '').slice(0, 160),
            phone: updates.phone.trim().slice(0, 40),
            gender: updates.gender || 'Male',
            avatarUrl: avatar,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        await updateDoc(
          ref,
          stripUndefined({
            fullName: updates.fullName.trim().slice(0, 100) || 'Customer',
            phone: updates.phone.trim().slice(0, 40),
            gender: updates.gender || 'Male',
            avatarUrl: avatar,
            updatedAt: serverTimestamp(),
          })
        );
      }
      showToast('Profile saved live to cloud.');
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not save customer profile.';
      console.error('updateCustomerProfile error:', path, err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // --- Barber Profile Save (Public + Private split + Admin Approval Request) ---
  const saveBarberProfile: SalonContextValue['saveBarberProfile'] = async (updates) => {
    if (!firebaseUser || activeRole !== 'barber') {
      return { ok: false, error: 'Please sign in with Google as a Barber.' };
    }
    if (!updates.fullName.trim() || !updates.phone.trim()) {
      return { ok: false, error: 'Full name and phone number are required.' };
    }
    if (!updates.qid.trim()) {
      return { ok: false, error: 'Qatar ID (QID) is required for Admin verification.' };
    }
    const uid = firebaseUser.uid;
    const pubRef = doc(db, 'barbers_public', uid);
    const privRef = doc(db, 'barbers_private', uid);
    const schedRef = doc(db, 'schedules', uid);

    try {
      const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);
      const batch = writeBatch(db);
      const avatar = isValidAvatarStr(updates.avatarUrl);
      const safePortfolio = updates.portfolioImages
        .filter((img) => typeof img === 'string' && img.length <= 120000)
        .slice(0, 6);
      const safeServiceMenu = updates.serviceMenu
        ? sanitizeServiceMenu(updates.serviceMenu)
        : undefined;
      const derivedSkills =
        safeServiceMenu && safeServiceMenu.length > 0
          ? safeServiceMenu.map((s) => s.name).slice(0, 15)
          : (updates.skills.length > 0 ? updates.skills : ['Haircut']).slice(0, 15);
      const safeSkills = derivedSkills;
      const safeDays = updates.workingDays.slice(0, 7);
      const rateQar =
        Number(updates.rateQar) > 0
          ? Math.min(100000, Math.max(0, Number(updates.rateQar)))
          : safeServiceMenu && safeServiceMenu.length > 0
          ? Math.min(...safeServiceMenu.map((s) => s.price))
          : 0;
      const yearsExp = Math.min(80, Math.max(0, Number(updates.yearsExperience) || 0));

      if (!pubSnap.exists()) {
        batch.set(
          pubRef,
          stripUndefined({
            id: uid,
            userId: uid,
            fullName: updates.fullName.trim().slice(0, 100),
            phone: updates.phone.trim().slice(0, 40),
            gender: updates.gender,
            rateQar,
            avatarUrl: avatar,
            portfolioImages: safePortfolio,
            bio: updates.bio.trim().slice(0, 1000),
            yearsExperience: yearsExp,
            skills: safeSkills,
            serviceMenu: safeServiceMenu,
            position: (updates.position.trim() || 'Barber').slice(0, 80),
            workingDays: safeDays,
            approvalStatus: 'pending',
            profileCompleted: true,
            isActive: true,
            rating: 5.0,
            reviewCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        batch.update(
          pubRef,
          stripUndefined({
            fullName: updates.fullName.trim().slice(0, 100),
            phone: updates.phone.trim().slice(0, 40),
            gender: updates.gender,
            rateQar,
            avatarUrl: avatar,
            portfolioImages: safePortfolio,
            bio: updates.bio.trim().slice(0, 1000),
            yearsExperience: yearsExp,
            skills: safeSkills,
            serviceMenu: safeServiceMenu,
            position: (updates.position.trim() || 'Barber').slice(0, 80),
            workingDays: safeDays,
            profileCompleted: true,
            updatedAt: serverTimestamp(),
          })
        );
      }

      if (!privSnap.exists()) {
        batch.set(privRef, {
          id: uid,
          userId: uid,
          fullName: updates.fullName.trim().slice(0, 100),
          email: (firebaseUser.email || '').slice(0, 160),
          phone: updates.phone.trim().slice(0, 40),
          gender: updates.gender,
          qid: updates.qid.trim().slice(0, 40),
          dateOfBirth: updates.dateOfBirth.slice(0, 20),
          nationality: updates.nationality.trim().slice(0, 80),
          rateQar,
          approvalStatus: 'pending',
          profileCompleted: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(privRef, {
          fullName: updates.fullName.trim().slice(0, 100),
          phone: updates.phone.trim().slice(0, 40),
          gender: updates.gender,
          qid: updates.qid.trim().slice(0, 40),
          dateOfBirth: updates.dateOfBirth.slice(0, 20),
          nationality: updates.nationality.trim().slice(0, 80),
          rateQar,
          profileCompleted: true,
          updatedAt: serverTimestamp(),
        });
      }

      if (updates.completeOnboarding) {
        const existingSched = schedules[uid];
        const nextSched = existingSched
          ? {
              ...existingSched,
              days: Object.fromEntries(
                Object.entries(existingSched.days).map(([dayKey, dayValue]) => [
                  dayKey,
                  safeDays.includes(dayKey as DayKey)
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
            }
          : createDefaultSchedule(uid, safeDays);

        batch.set(schedRef, {
          barberId: uid,
          slotDurationMinutes: nextSched.slotDurationMinutes,
          bufferMinutes: nextSched.bufferMinutes,
          emailNotifications: nextSched.emailNotifications,
          days: nextSched.days,
          updatedAt: serverTimestamp(),
        });

        const notifId = generateId('notif');
        batch.set(doc(db, 'notifications', notifId), {
          id: notifId,
          senderId: uid,
          recipientId: 'admin-owner',
          recipientRole: 'admin',
          title: 'New Barber Account Request',
          message: `${updates.fullName.trim()} (${updates.phone.trim()}) submitted their profile & QID for approval.`.slice(
            0,
            500
          ),
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (updates.completeOnboarding) {
        setRoute('barber');
        showToast(
          'Request sent live to Admin! Your ID will appear to customers after Admin accepts.'
        );
      } else {
        showToast('Barber profile saved live. QID, DOB & Nationality stay private to Admin.');
      }
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not save barber profile.';
      console.error('saveBarberProfile error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // --- Barber Schedule Save ---
  const saveBarberSchedule: SalonContextValue['saveBarberSchedule'] = async (
    schedule
  ) => {
    if (!firebaseUser || activeRole !== 'barber' || firebaseUser.uid !== schedule.barberId) {
      return { ok: false, error: 'You can only edit your own schedule.' };
    }
    try {
      await setDoc(doc(db, 'schedules', schedule.barberId), {
        barberId: schedule.barberId,
        slotDurationMinutes: schedule.slotDurationMinutes,
        bufferMinutes: schedule.bufferMinutes,
        emailNotifications: schedule.emailNotifications,
        days: schedule.days,
        updatedAt: serverTimestamp(),
      });
      showToast('Availability schedule saved live.');
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not save schedule.';
      console.error('saveBarberSchedule error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // --- Atomic Overlap-Safe Double-Booking-Proof Appointment Creation ---
  const bookAppointment: SalonContextValue['bookAppointment'] = async (input) => {
    if (!firebaseUser || activeRole !== 'customer') {
      return { ok: false, error: 'Sign in as a Customer to book.' };
    }
    const barber = publicBarbers.find(
      (b) =>
        b.id === input.barberId &&
        b.approvalStatus === 'approved' &&
        b.profileCompleted &&
        b.isActive
    );
    if (!barber) {
      return { ok: false, error: 'Selected barber is not currently available.' };
    }
    const barberServices = getBarberServices(barber, effectiveServices);
    const service = barberServices.find((s) => s.id === input.serviceId);
    if (!service) {
      return { ok: false, error: 'Selected service is no longer offered by this barber.' };
    }

    const durationMinutes = Math.min(240, Math.max(15, Number(service.durationMinutes) || 30));
    const slotIds = computeSlotBucketIds(
      barber.id,
      input.date,
      input.timeSlot,
      durationMinutes
    );
    const primarySlotId = slotIds[0];
    const appointmentId = generateBookingId();
    const endTime = minutesToTime(timeToMinutes(input.timeSlot) + durationMinutes);

    const apptRef = doc(db, 'appointments', appointmentId);

    try {
      await runTransaction(db, async (tx) => {
        // 1) Read ALL covered 15-minute buckets first (Firestore requires reads before writes).
        const bucketRefs = slotIds.map((id) => doc(db, 'booking_slots', id));
        const bucketSnaps = await Promise.all(bucketRefs.map((ref) => tx.get(ref)));

        for (const snap of bucketSnaps) {
          if (snap.exists() && snap.data()?.active === true) {
            throw new Error('SLOT_TAKEN');
          }
        }

        // 2) Lock ALL covered buckets atomically so overlapping durations cannot double-book.
        bucketRefs.forEach((ref, idx) => {
          const snap = bucketSnaps[idx];
          const bucketId = slotIds[idx];
          const tickTime =
            idx === 0
              ? input.timeSlot
              : (() => {
                  const parts = bucketId.split('_');
                  const last = parts[parts.length - 1] || input.timeSlot;
                  return last.replace('-', ':');
                })();
          if (snap.exists()) {
            tx.update(ref, {
              ownerId: firebaseUser.uid,
              appointmentId,
              endTime,
              durationMinutes,
              active: true,
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.set(ref, {
              slotId: bucketId,
              barberId: barber.id,
              barberOwnerId: barber.userId,
              ownerId: firebaseUser.uid,
              appointmentId,
              date: input.date,
              timeSlot: tickTime,
              endTime,
              durationMinutes,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });

        // 3) Create the appointment referencing primary slotId + all slotIds.
        tx.set(apptRef, {
          id: appointmentId,
          slotId: primarySlotId,
          slotIds,
          customerId: firebaseUser.uid,
          customerName: input.customerName.trim().slice(0, 100),
          customerEmail: (firebaseUser.email || '').slice(0, 160),
          customerPhone: input.customerPhone.trim().slice(0, 40),
          barberId: barber.id,
          barberName: barber.fullName.slice(0, 100),
          barberRateQar: barber.rateQar,
          serviceId: service.id,
          serviceName: service.name.slice(0, 100),
          servicePrice: service.price,
          serviceDuration: durationMinutes,
          date: input.date,
          timeSlot: input.timeSlot,
          endTime,
          notes: (input.notes?.trim() || '').slice(0, 500),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      // Notify BARBER, CUSTOMER (confirmation), and ADMIN with structured booking details.
      const meta = {
        appointmentId,
        customerName: input.customerName.trim().slice(0, 100),
        barberName: barber.fullName.slice(0, 100),
        serviceName: service.name.slice(0, 100),
        date: input.date,
        timeSlot: input.timeSlot,
        status: 'pending',
      };
      const timeLabel = formatTime12Hour(input.timeSlot);
      const notifBatch = writeBatch(db);

      const barberNotifId = generateId('notif');
      notifBatch.set(doc(db, 'notifications', barberNotifId), {
        id: barberNotifId,
        senderId: firebaseUser.uid,
        recipientId: barber.id,
        recipientRole: 'barber',
        title: 'New Booking Request',
        message: `${meta.customerName} requested ${service.name} (${service.price} QAR) on ${input.date} at ${timeLabel}.`.slice(
          0,
          500
        ),
        ...meta,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      const customerNotifId = generateId('notif');
      notifBatch.set(doc(db, 'notifications', customerNotifId), {
        id: customerNotifId,
        senderId: firebaseUser.uid,
        recipientId: firebaseUser.uid,
        recipientRole: 'customer',
        title: 'Booking Confirmation Sent',
        message: `Your booking ${appointmentId} with ${barber.fullName} for ${service.name} (${service.price} QAR) on ${input.date} at ${timeLabel} is pending confirmation.`.slice(
          0,
          500
        ),
        ...meta,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      const adminNotifId = generateId('notif');
      notifBatch.set(doc(db, 'notifications', adminNotifId), {
        id: adminNotifId,
        senderId: firebaseUser.uid,
        recipientId: 'admin-owner',
        recipientRole: 'admin',
        title: 'New Appointment Booked',
        message: `${meta.customerName} booked ${barber.fullName} for ${service.name} (${service.price} QAR) on ${input.date} at ${timeLabel}.`.slice(
          0,
          500
        ),
        ...meta,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      await notifBatch.commit().catch((err) => console.error('Notif batch error:', err));

      const nowIso = new Date().toISOString();
      const confirmed: Appointment = {
        id: appointmentId,
        slotId: primarySlotId,
        slotIds,
        customerId: firebaseUser.uid,
        customerName: input.customerName.trim(),
        customerEmail: firebaseUser.email || '',
        customerPhone: input.customerPhone.trim(),
        barberId: barber.id,
        barberName: barber.fullName,
        barberRateQar: barber.rateQar,
        serviceId: service.id,
        serviceName: service.name,
        servicePrice: service.price,
        serviceDuration: durationMinutes,
        date: input.date,
        timeSlot: input.timeSlot,
        endTime,
        notes: input.notes?.trim() || '',
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      showToast(`Booking ${appointmentId} confirmed live!`);
      return { ok: true, appointment: confirmed };
    } catch (err) {
      if (err instanceof Error && err.message === 'SLOT_TAKEN') {
        return {
          ok: false,
          error:
            'This time slot overlaps with an existing booking. Please choose another available time.',
        };
      }
      const msg =
        err instanceof Error ? err.message : 'Could not confirm booking. Please try again.';
      console.error('bookAppointment error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // --- Update Appointment Status (+ release ALL overlap buckets on cancel/reject) ---
  const updateAppointmentStatus: SalonContextValue['updateAppointmentStatus'] = async (
    appointmentId,
    nextStatus
  ) => {
    if (!firebaseUser || !activeRole) {
      return { ok: false, error: 'You must be signed in.' };
    }
    const appt = appointments.find((a) => a.id === appointmentId);
    if (!appt) return { ok: false, error: 'Appointment not found.' };

    const primarySlotId = appt.slotId || makeSlotId(appt.barberId, appt.date, appt.timeSlot);
    const idsToRelease =
      appt.slotIds && appt.slotIds.length > 0
        ? appt.slotIds
        : computeSlotBucketIds(
            appt.barberId,
            appt.date,
            appt.timeSlot,
            appt.serviceDuration || 30
          );
    if (!idsToRelease.includes(primarySlotId)) idsToRelease.unshift(primarySlotId);

    const releaseSlot = nextStatus === 'cancelled' || nextStatus === 'rejected';

    try {
      const snaps = releaseSlot
        ? await Promise.all(
            idsToRelease.map((id) => getDoc(doc(db, 'booking_slots', id)))
          )
        : [];
      const batch = writeBatch(db);
      batch.update(doc(db, 'appointments', appointmentId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      if (releaseSlot) {
        idsToRelease.forEach((id, idx) => {
          const snap = snaps[idx];
          if (snap?.exists() && snap.data()?.appointmentId === appt.id) {
            batch.update(doc(db, 'booking_slots', id), {
              active: false,
              updatedAt: serverTimestamp(),
            });
          }
        });
      }

      const meta = {
        appointmentId: appt.id,
        customerName: appt.customerName.slice(0, 100),
        barberName: appt.barberName.slice(0, 100),
        serviceName: appt.serviceName.slice(0, 100),
        date: appt.date,
        timeSlot: appt.timeSlot,
        status: nextStatus,
      };
      const timeLabel = formatTime12Hour(appt.timeSlot);
      const statusTitle = `Booking ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}`;
      const msgBody = `Booking ${appt.id} (${appt.serviceName} with ${appt.barberName} on ${appt.date} at ${timeLabel}) is now ${nextStatus}.`.slice(
        0,
        500
      );

      if (nextStatus === 'cancelled') {
        // Notify BOTH customer and barber on cancellation
        const custNotifId = generateId('notif');
        batch.set(doc(db, 'notifications', custNotifId), {
          id: custNotifId,
          senderId: firebaseUser.uid,
          recipientId: appt.customerId,
          recipientRole: 'customer',
          title: statusTitle,
          message: msgBody,
          ...meta,
          isRead: false,
          createdAt: serverTimestamp(),
        });
        const barberNotifId = generateId('notif');
        batch.set(doc(db, 'notifications', barberNotifId), {
          id: barberNotifId,
          senderId: firebaseUser.uid,
          recipientId: appt.barberId,
          recipientRole: 'barber',
          title: statusTitle,
          message: msgBody,
          ...meta,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } else {
        const recipientId = activeRole === 'customer' ? appt.barberId : appt.customerId;
        const recipientRole: UserRole = activeRole === 'customer' ? 'barber' : 'customer';
        const notifId = generateId('notif');
        batch.set(doc(db, 'notifications', notifId), {
          id: notifId,
          senderId: firebaseUser.uid,
          recipientId,
          recipientRole,
          title: statusTitle,
          message: msgBody,
          ...meta,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      showToast(`Appointment ${appt.id} updated to ${nextStatus}.`);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not update booking status.';
      console.error('updateAppointmentStatus error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // --- Atomic Reschedule Appointment (releases old buckets, locks new buckets, notifies both parties) ---
  const rescheduleAppointment: SalonContextValue['rescheduleAppointment'] = async (
    appointmentId,
    newDate,
    newTimeSlot
  ) => {
    if (!firebaseUser || !activeRole) {
      return { ok: false, error: 'You must be signed in to reschedule.' };
    }
    const appt = appointments.find((a) => a.id === appointmentId);
    if (!appt) return { ok: false, error: 'Appointment not found.' };
    if (['cancelled', 'rejected', 'completed'].includes(appt.status)) {
      return { ok: false, error: 'This booking can no longer be rescheduled.' };
    }
    if (appt.date === newDate && appt.timeSlot === newTimeSlot) {
      return { ok: false, error: 'Pick a different date or time slot.' };
    }

    const durationMinutes = Math.min(240, Math.max(15, Number(appt.serviceDuration) || 30));
    const newEndTime = minutesToTime(timeToMinutes(newTimeSlot) + durationMinutes);
    const oldIds =
      appt.slotIds && appt.slotIds.length > 0
        ? appt.slotIds
        : computeSlotBucketIds(appt.barberId, appt.date, appt.timeSlot, durationMinutes);
    if (appt.slotId && !oldIds.includes(appt.slotId)) oldIds.unshift(appt.slotId);
    const newIds = computeSlotBucketIds(appt.barberId, newDate, newTimeSlot, durationMinutes);
    const newPrimarySlotId = newIds[0];

    try {
      await runTransaction(db, async (tx) => {
        const allIds = Array.from(new Set([...oldIds, ...newIds]));
        const refs = allIds.map((id) => doc(db, 'booking_slots', id));
        const snaps = await Promise.all(refs.map((r) => tx.get(r)));
        const snapMap = new Map(allIds.map((id, i) => [id, snaps[i]]));

        // Verify none of the NEW buckets are actively held by ANOTHER appointment.
        for (const id of newIds) {
          const s = snapMap.get(id);
          if (s?.exists() && s.data()?.active === true && s.data()?.appointmentId !== appt.id) {
            throw new Error('SLOT_TAKEN');
          }
        }

        // Release old buckets that aren't part of the new reservation.
        const newSet = new Set(newIds);
        for (const id of oldIds) {
          if (newSet.has(id)) continue;
          const s = snapMap.get(id);
          if (s?.exists() && s.data()?.appointmentId === appt.id) {
            tx.update(doc(db, 'booking_slots', id), {
              active: false,
              updatedAt: serverTimestamp(),
            });
          }
        }

        // Lock all new buckets atomically.
        const barberOwnerId = appt.barberId;
        newIds.forEach((id, idx) => {
          const s = snapMap.get(id);
          const tickTime =
            idx === 0
              ? newTimeSlot
              : (() => {
                  const parts = id.split('_');
                  return (parts[parts.length - 1] || newTimeSlot).replace('-', ':');
                })();
          if (s?.exists()) {
            tx.update(doc(db, 'booking_slots', id), {
              ownerId: appt.customerId,
              appointmentId: appt.id,
              endTime: newEndTime,
              durationMinutes,
              active: true,
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.set(doc(db, 'booking_slots', id), {
              slotId: id,
              barberId: appt.barberId,
              barberOwnerId,
              ownerId: appt.customerId,
              appointmentId: appt.id,
              date: newDate,
              timeSlot: tickTime,
              endTime: newEndTime,
              durationMinutes,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });

        tx.update(doc(db, 'appointments', appt.id), {
          date: newDate,
          timeSlot: newTimeSlot,
          endTime: newEndTime,
          slotId: newPrimarySlotId,
          slotIds: newIds,
          updatedAt: serverTimestamp(),
        });
      });

      // Notify BOTH customer and barber + Admin
      const timeLabel = formatTime12Hour(newTimeSlot);
      const meta = {
        appointmentId: appt.id,
        customerName: appt.customerName.slice(0, 100),
        barberName: appt.barberName.slice(0, 100),
        serviceName: appt.serviceName.slice(0, 100),
        date: newDate,
        timeSlot: newTimeSlot,
        status: appt.status,
      };
      const body = `Booking ${appt.id} (${appt.serviceName}) moved from ${appt.date} ${formatTime12Hour(appt.timeSlot)} to ${newDate} at ${timeLabel}.`.slice(
        0,
        500
      );
      const batch = writeBatch(db);
      [
        { recipientId: appt.customerId, recipientRole: 'customer' as UserRole },
        { recipientId: appt.barberId, recipientRole: 'barber' as UserRole },
        { recipientId: 'admin-owner', recipientRole: 'admin' as UserRole },
      ].forEach(({ recipientId, recipientRole }) => {
        const nid = generateId('notif');
        batch.set(doc(db, 'notifications', nid), {
          id: nid,
          senderId: firebaseUser.uid,
          recipientId,
          recipientRole,
          title: 'Appointment Rescheduled',
          message: body,
          ...meta,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      });
      await batch.commit().catch(() => {});

      showToast(`Booking ${appt.id} rescheduled to ${newDate} at ${timeLabel}.`);
      return { ok: true };
    } catch (err) {
      if (err instanceof Error && err.message === 'SLOT_TAKEN') {
        return {
          ok: false,
          error: 'Selected new slot is already booked. Please pick another time.',
        };
      }
      const msg = err instanceof Error ? err.message : 'Could not reschedule appointment.';
      console.error('rescheduleAppointment error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // --- Barber-owned "My Services" CRUD (stored cleanly in /services with barberId) ---
  const addBarberService: SalonContextValue['addBarberService'] = async (serviceData) => {
    if (!firebaseUser || activeRole !== 'barber') {
      return { ok: false, error: 'Sign in as a Barber to add services.' };
    }
    const id = generateId('bsvc');
    const barberName = (currentBarber?.fullName || firebaseUser.displayName || 'Barber').slice(
      0,
      100
    );
    try {
      await setDoc(
        doc(db, 'services', id),
        stripUndefined({
          id,
          barberId: firebaseUser.uid,
          barberName,
          name: serviceData.name.trim().slice(0, 100),
          description: serviceData.description.trim().slice(0, 600),
          price: Math.min(100000, Math.max(0, Math.round(Number(serviceData.price) || 0))),
          durationMinutes: Math.min(
            480,
            Math.max(5, Math.round(Number(serviceData.durationMinutes) || 30))
          ),
          imageUrl: isValidAvatarStr(serviceData.imageUrl),
          category: (serviceData.category.trim() || 'Hair').slice(0, 50),
          isActive: serviceData.isActive !== false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      showToast(`Added "${serviceData.name}" (${serviceData.price} QAR).`);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not add service.';
      console.error('addBarberService error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateBarberService: SalonContextValue['updateBarberService'] = async (
    id,
    updates
  ) => {
    if (!firebaseUser || activeRole !== 'barber') {
      return { ok: false, error: 'Sign in as a Barber to edit services.' };
    }
    try {
      await updateDoc(
        doc(db, 'services', id),
        stripUndefined({
          name: updates.name?.trim().slice(0, 100),
          description:
            updates.description !== undefined
              ? updates.description.trim().slice(0, 600)
              : undefined,
          price:
            updates.price !== undefined
              ? Math.min(100000, Math.max(0, Math.round(Number(updates.price))))
              : undefined,
          durationMinutes:
            updates.durationMinutes !== undefined
              ? Math.min(480, Math.max(5, Math.round(Number(updates.durationMinutes))))
              : undefined,
          imageUrl:
            updates.imageUrl !== undefined
              ? isValidAvatarStr(updates.imageUrl)
              : undefined,
          category: updates.category?.trim().slice(0, 50),
          isActive: updates.isActive,
          updatedAt: serverTimestamp(),
        })
      );
      showToast('Service updated live.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update service.';
      console.error('updateBarberService error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const deleteBarberService: SalonContextValue['deleteBarberService'] = async (id) => {
    if (!firebaseUser || activeRole !== 'barber') {
      return { ok: false, error: 'Sign in as a Barber to delete services.' };
    }
    try {
      await deleteDoc(doc(db, 'services', id));
      showToast('Service deleted.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete service.';
      console.error('deleteBarberService error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // --- Verified Customer Reviews (1 review per completed booking) ---
  const submitReview: SalonContextValue['submitReview'] = async ({
    appointmentId,
    rating,
    comment,
  }) => {
    if (!firebaseUser || activeRole !== 'customer') {
      return { ok: false, error: 'Sign in as a Customer to submit a review.' };
    }
    const appt = appointments.find(
      (a) => a.id === appointmentId && a.customerId === firebaseUser.uid
    );
    if (!appt) {
      return { ok: false, error: 'Booking not found.' };
    }
    if (appt.status !== 'completed') {
      return { ok: false, error: 'Only completed bookings can be reviewed.' };
    }
    if (reviews.some((r) => r.appointmentId === appointmentId)) {
      return { ok: false, error: 'You have already reviewed this booking.' };
    }
    const safeRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    try {
      await setDoc(doc(db, 'reviews', appointmentId), {
        id: appointmentId,
        appointmentId,
        barberId: appt.barberId,
        customerId: firebaseUser.uid,
        customerName: (
          currentCustomer?.fullName ||
          appt.customerName ||
          firebaseUser.displayName ||
          'Customer'
        ).slice(0, 100),
        serviceName: (appt.serviceName || 'Grooming').slice(0, 100),
        rating: safeRating,
        comment: comment.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
      });
      showToast('Thank you! Your review is now live.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not submit review.';
      console.error('submitReview error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const enableBrowserNotifications = async () => {
    const res = await requestBrowserPushPermission();
    setNotificationPermission(res.permission);
    if (res.permission === 'granted') {
      showToast(res.note || 'Browser notifications enabled.');
      return { ok: true, note: res.note };
    }
    return { ok: false, note: res.note };
  };

  // --- Admin: Approve / Reject Barber ---
  const setBarberApproval: SalonContextValue['setBarberApproval'] = async (
    barberId,
    status
  ) => {
    if (!cloudAdminConnected || !firebaseUser) {
      const error = 'Authorized Firebase Admin sign-in is required.';
      showToast(error, 'error');
      return { ok: false, error };
    }
    try {
      const privRef = doc(db, 'barbers_private', barberId);
      const privSnap = await getDoc(privRef);
      const batch = writeBatch(db);
      batch.update(doc(db, 'barbers_public', barberId), {
        approvalStatus: status,
        isActive: status === 'approved',
        updatedAt: serverTimestamp(),
      });
      if (privSnap.exists()) {
        batch.update(privRef, {
          approvalStatus: status,
          updatedAt: serverTimestamp(),
        });
      }
      const notifId = generateId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        senderId: firebaseUser.uid,
        recipientId: barberId,
        recipientRole: 'barber',
        title:
          status === 'approved'
            ? 'Account Accepted — Now Live'
            : 'Account Request Rejected',
        message:
          status === 'approved'
            ? 'Admin accepted your barber account. Customers can now see and book you.'
            : 'Admin rejected your barber account request. Please contact the salon owner.',
        isRead: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        status === 'approved'
          ? 'Barber approved! Now visible live to all customers.'
          : 'Barber rejected.'
      );
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not update barber approval status.';
      console.error('setBarberApproval error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const toggleBarberActive: SalonContextValue['toggleBarberActive'] = async (barberId) => {
    if (!cloudAdminConnected) {
      const error = 'Authorized Firebase Admin sign-in is required.';
      showToast(error, 'error');
      return { ok: false, error };
    }
    const target = barbers.find((b) => b.id === barberId);
    if (!target) return { ok: false, error: 'Barber not found.' };
    try {
      const nextActive = !target.isActive;
      await updateDoc(doc(db, 'barbers_public', barberId), {
        isActive: nextActive,
        updatedAt: serverTimestamp(),
      });
      showToast(
        nextActive
          ? `${target.fullName} reactivated and visible to customers.`
          : `${target.fullName} suspended and hidden from customers.`
      );
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not update barber active status.';
      console.error('toggleBarberActive error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // --- Admin Services CRUD ---
  const addService: SalonContextValue['addService'] = async (serviceData) => {
    if (!cloudAdminConnected) {
      return { ok: false, error: 'Authorized Admin sign-in required.' };
    }
    const id = generateId('svc');
    try {
      await setDoc(
        doc(db, 'services', id),
        stripUndefined({
          id,
          name: serviceData.name.trim().slice(0, 100),
          description: serviceData.description.trim().slice(0, 600),
          price: Math.min(100000, Math.max(0, Number(serviceData.price) || 0)),
          durationMinutes: Math.min(480, Math.max(5, Number(serviceData.durationMinutes) || 30)),
          imageUrl: isValidAvatarStr(serviceData.imageUrl),
          category: (serviceData.category.trim() || 'Hair').slice(0, 50),
          isActive: serviceData.isActive !== false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      showToast(`Service "${serviceData.name}" added (${serviceData.price} QAR).`);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not add service.';
      console.error('addService error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateService: SalonContextValue['updateService'] = async (id, updates) => {
    if (!cloudAdminConnected) {
      return { ok: false, error: 'Authorized Admin sign-in required.' };
    }
    try {
      await updateDoc(
        doc(db, 'services', id),
        stripUndefined({
          name: updates.name?.trim().slice(0, 100),
          description: updates.description?.trim().slice(0, 600),
          price: updates.price !== undefined ? Math.max(0, Number(updates.price)) : undefined,
          durationMinutes:
            updates.durationMinutes !== undefined
              ? Math.max(5, Number(updates.durationMinutes))
              : undefined,
          category: updates.category?.trim().slice(0, 50),
          isActive: updates.isActive,
          updatedAt: serverTimestamp(),
        })
      );
      showToast('Service updated live.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update service.';
      console.error('updateService error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const deleteService: SalonContextValue['deleteService'] = async (id) => {
    if (!cloudAdminConnected) {
      return { ok: false, error: 'Authorized Admin sign-in required.' };
    }
    try {
      await deleteDoc(doc(db, 'services', id));
      showToast('Service removed.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete service.';
      console.error('deleteService error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const seedStarterServices = async (): Promise<ActionResult> => {
    if (!cloudAdminConnected) {
      return { ok: false, error: 'Authorized Admin sign-in required.' };
    }
    try {
      const batch = writeBatch(db);
      INITIAL_SERVICES.slice(0, 6).forEach((svc) => {
        batch.set(
          doc(db, 'services', svc.id),
          stripUndefined({
            id: svc.id,
            name: svc.name,
            description: svc.description,
            price: svc.price,
            durationMinutes: svc.durationMinutes,
            imageUrl: svc.imageUrl,
            category: svc.category,
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      });
      await batch.commit();
      showToast('Starter salon services (QAR) saved to cloud database.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load starter services.';
      console.error('seedStarterServices error:', err);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const markNotificationRead = (id: string) => {
    if (!firebaseUser) return;
    void updateDoc(doc(db, 'notifications', id), { isRead: true }).catch((err) =>
      console.error('Mark read failed:', err)
    );
  };

  const markAllNotificationsRead = () => {
    if (!firebaseUser) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { isRead: true });
    });
    void batch.commit().catch((err) => console.error('Mark all read failed:', err));
  };

  const submitContactMessage = async (
    input: Omit<ContactMessage, 'id' | 'createdAt'>
  ) => {
    const id = generateId('msg');
    try {
      await setDoc(doc(db, 'contact_messages', id), {
        id,
        name: input.name.trim().slice(0, 100),
        email: input.email.trim().slice(0, 160),
        phone: input.phone.trim().slice(0, 40),
        subject: (input.subject.trim() || 'General inquiry').slice(0, 120),
        message: input.message.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
      });
      showToast('Message sent live to STYLE ZONE SALOON Admin.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send message.';
      console.error('submitContactMessage error:', err);
      showToast(msg, 'error');
    }
  };

  const usersList = useMemo<UserAccount[]>(
    () => (currentUser ? [currentUser] : []),
    [currentUser]
  );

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
    authReady,
    cloudAdminConnected,
    cloudLoading,
    cloudError,
    users: usersList,
    barbers,
    customers,
    schedules,
    services: effectiveServices,
    reviews,
    appointments,
    bookedSlots,
    notifications,
    contactMessages,
    currentUser,
    currentBarber,
    currentCustomer,
    notificationPermission,
    enableBrowserNotifications,
    googleUser: firebaseUser,
    sheetsConnected: Boolean(sheetsAccessToken),
    spreadsheetId,
    spreadsheetTitle,
    spreadsheetUrl,
    lastSyncedAt,
    connectGoogleSheetsAuth,
    createAndLinkSpreadsheet,
    linkExistingSpreadsheet,
    syncNowToGoogleSheets,
    loginCustomerWithCredentials,
    registerCustomerWithCredentials,
    loginCustomerWithGoogle,
    loginBarberWithCredentials,
    registerBarberWithCredentials,
    loginBarberWithGoogle,
    loginAdminPassword,
    requestAdminPasswordReset,
    loginAdminWithGoogle,
    logout,
    updateCustomerProfile,
    saveBarberProfile,
    saveBarberSchedule,
    bookAppointment,
    updateAppointmentStatus,
    rescheduleAppointment,
    addBarberService,
    updateBarberService,
    deleteBarberService,
    submitReview,
    setBarberApproval,
    toggleBarberActive,
    addService,
    updateService,
    deleteService,
    seedStarterServices,
    markNotificationRead,
    markAllNotificationsRead,
    submitContactMessage,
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
