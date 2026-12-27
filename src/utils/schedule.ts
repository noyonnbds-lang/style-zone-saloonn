import {
  Appointment,
  BarberSchedule,
  DAY_KEYS,
  DAY_SHORT_LABELS,
  DayKey,
} from '../types/salon';

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12Hour(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, daysToAdd: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + daysToAdd);
  const ny = date.getFullYear();
  const nm = String(date.getMonth() + 1).padStart(2, '0');
  const nd = String(date.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getDayKeyFromISO(dateISO: string): DayKey {
  const [y, m, d] = dateISO.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const jsDay = date.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const map: Record<number, DayKey> = {
    0: 'sunday',
    1: 'monday',
    2: 'tuesday',
    3: 'wednesday',
    4: 'thursday',
    5: 'friday',
    6: 'saturday',
  };
  return map[jsDay];
}

export function formatDateDisplay(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatAvailableDaysSummary(schedule?: BarberSchedule): string {
  if (!schedule) return 'Not configured';
  const enabledDays = DAY_KEYS.filter(
    (day) => schedule.days[day]?.enabled && schedule.days[day].periods.length > 0
  );
  if (enabledDays.length === 0) return 'Unavailable';
  return enabledDays.map((d) => DAY_SHORT_LABELS[d]).join(', ');
}

export function formatHoursSummary(schedule?: BarberSchedule): string {
  if (!schedule) return 'Hours pending';
  const firstEnabled = DAY_KEYS.find(
    (day) => schedule.days[day]?.enabled && schedule.days[day].periods.length > 0
  );
  if (!firstEnabled) return 'Unavailable';
  const periods = schedule.days[firstEnabled].periods;
  const start = periods[0].start;
  const end = periods[periods.length - 1].end;
  return `${formatTime12Hour(start)} – ${formatTime12Hour(end)}`;
}

export interface ComputedSlot {
  start: string; // "HH:mm"
  end: string; // "HH:mm"
  label: string; // "09:00 AM"
}

export function isSlotBooked(
  barberId: string,
  dateISO: string,
  startHHMM: string,
  endHHMM: string,
  appointments: Appointment[]
): boolean {
  const slotStart = timeToMinutes(startHHMM);
  const slotEnd = timeToMinutes(endHHMM);
  return appointments.some((appt) => {
    if (appt.barberId !== barberId) return false;
    if (appt.date !== dateISO) return false;
    if (appt.status === 'cancelled' || appt.status === 'rejected') return false;
    const apptStart = timeToMinutes(appt.timeSlot);
    const apptEnd = timeToMinutes(appt.endTime || minutesToTime(apptStart + 45));
    return slotStart < apptEnd && slotEnd > apptStart;
  });
}

/**
 * Generates strictly available time slots for a barber on a given date,
 * honoring enabled days, multiple periods, break times, past-time cutoff,
 * and existing non-cancelled/non-rejected appointments.
 */
export function getAvailableSlots(
  schedule: BarberSchedule | undefined,
  dateISO: string,
  appointments: Appointment[],
  overrideDurationMinutes?: number,
  options?: { ignorePastCutoff?: boolean; ignoreBooked?: boolean }
): ComputedSlot[] {
  if (!schedule || !dateISO) return [];
  const dayKey = getDayKeyFromISO(dateISO);
  const daySchedule = schedule.days[dayKey];
  if (!daySchedule || !daySchedule.enabled || daySchedule.periods.length === 0) {
    return [];
  }

  const slotStep = schedule.slotDurationMinutes || 45;
  const slotDuration = overrideDurationMinutes || slotStep;
  const buffer = schedule.bufferMinutes || 0;
  const todayISO = getTodayISO();
  const now = new Date();
  const currentMinutesNow = now.getHours() * 60 + now.getMinutes() + 15;

  const slots: ComputedSlot[] = [];
  const seen = new Set<string>();

  const sortedPeriods = [...daySchedule.periods]
    .filter((p) => p.start && p.end && timeToMinutes(p.end) > timeToMinutes(p.start))
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

  for (const period of sortedPeriods) {
    const pStart = timeToMinutes(period.start);
    const pEnd = timeToMinutes(period.end);

    for (let cursor = pStart; cursor + slotDuration <= pEnd; cursor += slotStep + buffer) {
      const start = minutesToTime(cursor);
      const end = minutesToTime(cursor + slotDuration);

      if (seen.has(start)) continue;

      // Cutoff past times if booking for today
      if (!options?.ignorePastCutoff && dateISO === todayISO && cursor < currentMinutesNow) {
        continue;
      }

      // Check break overlap
      const hitsBreak = daySchedule.breaks.some((b) => {
        if (!b.start || !b.end) return false;
        const bStart = timeToMinutes(b.start);
        const bEnd = timeToMinutes(b.end);
        if (bEnd <= bStart) return false;
        return cursor < bEnd && cursor + slotDuration > bStart;
      });
      if (hitsBreak) continue;

      // Check already-booked appointment overlap
      if (
        !options?.ignoreBooked &&
        isSlotBooked(schedule.barberId, dateISO, start, end, appointments)
      ) {
        continue;
      }

      seen.add(start);
      slots.push({
        start,
        end,
        label: formatTime12Hour(start),
      });
    }
  }

  return slots.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
}

export function generateBookingId(): string {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `SZ-${randomDigits}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createDefaultSchedule(barberId: string, workingDays?: DayKey[]): BarberSchedule {
  const enabledSet = new Set<DayKey>(
    workingDays && workingDays.length > 0
      ? workingDays
      : ['monday', 'tuesday', 'thursday', 'friday', 'saturday']
  );

  const days = {} as BarberSchedule['days'];
  for (const day of DAY_KEYS) {
    days[day] = {
      enabled: enabledSet.has(day),
      periods: enabledSet.has(day)
        ? [{ id: `${day}-p1`, start: '09:00', end: '18:00' }]
        : [],
      breaks: enabledSet.has(day)
        ? [{ id: `${day}-b1`, start: '13:00', end: '14:00' }]
        : [],
    };
  }

  return {
    barberId,
    slotDurationMinutes: 45,
    bufferMinutes: 0,
    emailNotifications: true,
    days,
    updatedAt: new Date().toISOString(),
  };
}
