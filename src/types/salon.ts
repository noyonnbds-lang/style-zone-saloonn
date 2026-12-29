export type UserRole = 'customer' | 'barber' | 'admin';

export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export const DAY_KEYS: DayKey[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const DAY_LABELS: Record<DayKey, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

export const DAY_SHORT_LABELS: Record<DayKey, string> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

export type BarberApprovalStatus = 'pending' | 'approved' | 'rejected';

export type AppointmentStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'cancelled';

export type Gender = 'Male' | 'Female' | 'Other';

export interface UserAccount {
  id: string;
  email: string;
  passwordHash?: string; // preview-mode only; never used in production auth
  role: UserRole;
  fullName: string;
  phone: string;
  gender?: Gender;
  avatarUrl?: string;
  authProvider: 'google' | 'email' | 'phone';
  createdAt: string;
}

export interface BarberServiceItem {
  id: string;
  name: string;
  price: number; // QAR
  durationMinutes: number;
}

export interface BarberProfile {
  id: string; // matches userId
  userId: string;
  fullName: string;
  email: string; // Private — visible to Admin & barber only
  phone: string; // Public — visible to customers
  gender: Gender; // Public — visible to customers
  qid: string; // Qatar ID — PRIVATE (Admin & barber only)
  dateOfBirth: string; // YYYY-MM-DD — PRIVATE (Admin & barber only)
  nationality: string; // PRIVATE (Admin & barber only)
  rateQar: number; // Barber's own base charge fee in Qatari Riyal (QAR)
  avatarUrl?: string;
  portfolioImages: string[]; // Sample work photos uploaded by barber
  bio: string;
  yearsExperience: number;
  skills: string[];
  serviceMenu?: BarberServiceItem[]; // Barber's own selected services & QAR prices
  position: string;
  workingDays: DayKey[];
  approvalStatus: BarberApprovalStatus;
  profileCompleted: boolean;
  isActive: boolean;
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerProfile {
  id: string; // matches userId
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  gender?: Gender;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimeRange {
  id: string;
  start: string; // "HH:mm" 24-hour format
  end: string; // "HH:mm" 24-hour format
}

export interface DaySchedule {
  enabled: boolean;
  periods: TimeRange[];
  breaks: TimeRange[];
}

export interface BarberSchedule {
  barberId: string;
  slotDurationMinutes: 30 | 45 | 60;
  bufferMinutes: 0 | 5 | 10 | 15;
  emailNotifications: boolean;
  days: Record<DayKey, DaySchedule>;
  updatedAt: string;
}

export interface SalonService {
  id: string;
  barberId?: string;
  barberName?: string;
  name: string;
  description: string;
  price: number; // QAR
  durationMinutes: number;
  imageUrl?: string;
  category: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BarberReview {
  id: string; // matches appointmentId to enforce 1 review per completed booking
  appointmentId: string;
  barberId: string;
  customerId: string;
  customerName: string;
  serviceName: string;
  rating: number; // 1 to 5
  comment: string;
  createdAt: string;
}

export interface RatingStats {
  average: number;
  count: number;
}

export interface Appointment {
  id: string; // e.g. SZ-849201
  slotId?: string;
  slotIds?: string[];
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  barberId: string;
  barberName: string;
  barberRateQar?: number;
  serviceId: string;
  serviceName: string;
  servicePrice: number; // QAR
  serviceDuration: number;
  date: string; // YYYY-MM-DD
  timeSlot: string; // "HH:mm"
  endTime: string; // "HH:mm"
  notes?: string;
  status: AppointmentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  recipientId: string; // userId or 'admin-owner'
  recipientRole: UserRole;
  title: string;
  message: string;
  appointmentId?: string;
  customerName?: string;
  barberName?: string;
  serviceName?: string;
  date?: string;
  timeSlot?: string;
  status?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface BookingSlot {
  slotId: string;
  barberId: string;
  barberOwnerId: string;
  ownerId: string;
  appointmentId: string;
  date: string;
  timeSlot: string;
  endTime?: string;
  durationMinutes?: number;
  active: boolean;
}

export type AppRoute = 'home' | 'customer' | 'barber' | 'barber-onboarding' | 'admin';

export interface AuthModalState {
  open: boolean;
  portal: UserRole;
  mode: 'login' | 'register';
}
