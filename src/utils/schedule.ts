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

export interface SlotWithStatus extends ComputedSlot {
  status: 'available' | 'booked';
}

export function makeSlotDocId(barberId: string, date: string, timeHHMM: string): string {
  return `${barberId}_${date}_${timeHHMM.replace(':', '-')}`;
}

/**
 * Computes all 15-minute lock bucket document IDs covering [startHHMM, startHHMM + durationMinutes).
 * Always includes the exact startHHMM slot document first so primary slotId checks work cleanly.
 */
export function computeSlotBucketIds(
  barberId: string,
  dateISO: string,
  startHHMM: string,
  durationMinutes: number
): string[] {
  const startMin = timeToMinutes(startHHMM);
  const dur = Math.min(240, Math.max(15, Math.round(durationMinutes || 30)));
  const endMin = startMin + dur;
  const ids: string[] = [];
  const primary = makeSlotDocId(barberId, dateISO, startHHMM);
  ids.push(primary);

  // Align bucket traversal to 15-minute ticks covering the full duration
  const firstTick = Math.floor(startMin / 15) * 15;
  for (let t = firstTick; t < endMin; t += 15) {
    const id = makeSlotDocId(barberId, dateISO, minutesToTime(t));
    if (!ids.includes(id)) {
      ids.push(id);
      if (ids.length >= 16) break;
    }
  }
  return ids;
}

export interface BookedSlotRange {
  barberId: string;
  date: string;
  timeSlot: string;
  endTime?: string;
  durationMinutes?: number;
  appointmentId?: string;
}

export function isSlotBooked(
  barberId: string,
  dateISO: string,
  startHHMM: string,
  endHHMM: string,
  appointments: BookedSlotRange[],
  excludeAppointmentId?: string
): boolean {
  const slotStart = timeToMinutes(startHHMM);
  const slotEnd = timeToMinutes(endHHMM);
  return appointments.some((item) => {
    if (item.barberId !== barberId) return false;
    if (item.date !== dateISO) return false;
    if (excludeAppointmentId && item.appointmentId === excludeAppointmentId) return false;
    const status = (item as { status?: string }).status;
    if (status === 'cancelled' || status === 'rejected') return false;
    const apptStart = timeToMinutes(item.timeSlot);
    const apptEnd = item.endTime
      ? timeToMinutes(item.endTime)
      : apptStart + Math.max(15, Number(item.durationMinutes || 45));
    return slotStart < apptEnd && slotEnd > apptStart;
  });
}

/**
 * Generates ALL schedule slots (available + booked) so customers clearly see
 * which time slots are already taken (disabled as "Booked") while open slots
 * remain selectable.
 */
export function getSlotsWithAvailability(
  schedule: BarberSchedule | undefined,
  dateISO: string,
  bookedRanges: BookedSlotRange[],
  overrideDurationMinutes?: number,
  options?: { ignorePastCutoff?: boolean; excludeAppointmentId?: string }
): SlotWithStatus[] {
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

  const slots: SlotWithStatus[] = [];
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

      if (!options?.ignorePastCutoff && dateISO === todayISO && cursor < currentMinutesNow) {
        continue;
      }

      const hitsBreak = daySchedule.breaks.some((b) => {
        if (!b.start || !b.end) return false;
        const bStart = timeToMinutes(b.start);
        const bEnd = timeToMinutes(b.end);
        if (bEnd <= bStart) return false;
        return cursor < bEnd && cursor + slotDuration > bStart;
      });
      if (hitsBreak) continue;

      const booked = isSlotBooked(
        schedule.barberId,
        dateISO,
        start,
        end,
        bookedRanges,
        options?.excludeAppointmentId
      );

      seen.add(start);
      slots.push({
        start,
        end,
        label: formatTime12Hour(start),
        status: booked ? 'booked' : 'available',
      });
    }
  }

  return slots.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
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
  const all = getSlotsWithAvailability(
    schedule,
    dateISO,
    appointments.map((a) => ({
      barberId: a.barberId,
      date: a.date,
      timeSlot: a.timeSlot,
      endTime: a.endTime,
      durationMinutes: a.serviceDuration,
      appointmentId: a.id,
      status: a.status,
    })),
    overrideDurationMinutes,
    { ignorePastCutoff: options?.ignorePastCutoff }
  );
  if (options?.ignoreBooked) {
    return all.map(({ start, end, label }) => ({ start, end, label }));
  }
  return all
    .filter((s) => s.status === 'available')
    .map(({ start, end, label }) => ({ start, end, label }));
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
