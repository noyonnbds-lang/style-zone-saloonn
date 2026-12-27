import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Save, Clock, Copy } from 'lucide-react';
import { useSalon } from '../../context/SalonContext';
import { BarberSchedule, DAY_KEYS, DAY_LABELS, DayKey } from '../../types/salon';
import {
  addDaysISO,
  createDefaultSchedule,
  formatTime12Hour,
  generateId,
  getAvailableSlots,
  getDayKeyFromISO,
  getTodayISO,
} from '../../utils/schedule';

interface ScheduleManagerProps {
  barberId: string;
}

export const ScheduleManager: React.FC<ScheduleManagerProps> = ({ barberId }) => {
  const { schedules, appointments, saveBarberSchedule } = useSalon();

  const initialSchedule = schedules[barberId] || createDefaultSchedule(barberId);
  const [draft, setDraft] = useState<BarberSchedule>(() =>
    JSON.parse(JSON.stringify(initialSchedule))
  );
  const [previewDay, setPreviewDay] = useState<DayKey>('monday');

  const updateDay = (
    day: DayKey,
    updater: (prev: BarberSchedule['days'][DayKey]) => BarberSchedule['days'][DayKey]
  ) => {
    setDraft((prev) => ({
      ...prev,
      days: {
        ...prev.days,
        [day]: updater(prev.days[day]),
      },
    }));
  };

  const toggleDayEnabled = (day: DayKey) => {
    updateDay(day, (d) => ({
      ...d,
      enabled: !d.enabled,
      periods:
        !d.enabled && d.periods.length === 0
          ? [{ id: generateId('p'), start: '09:00', end: '18:00' }]
          : d.periods,
    }));
  };

  const addPeriod = (day: DayKey) => {
    updateDay(day, (d) => ({
      ...d,
      enabled: true,
      periods: [
        ...d.periods,
        { id: generateId('p'), start: '14:00', end: '20:00' },
      ],
    }));
  };

  const removePeriod = (day: DayKey, periodId: string) => {
    updateDay(day, (d) => ({
      ...d,
      periods: d.periods.filter((p) => p.id !== periodId),
    }));
  };

  const updatePeriod = (
    day: DayKey,
    periodId: string,
    field: 'start' | 'end',
    value: string
  ) => {
    updateDay(day, (d) => ({
      ...d,
      periods: d.periods.map((p) =>
        p.id === periodId ? { ...p, [field]: value } : p
      ),
    }));
  };

  const addBreak = (day: DayKey) => {
    updateDay(day, (d) => ({
      ...d,
      breaks: [...d.breaks, { id: generateId('b'), start: '13:00', end: '14:00' }],
    }));
  };

  const removeBreak = (day: DayKey, breakId: string) => {
    updateDay(day, (d) => ({
      ...d,
      breaks: d.breaks.filter((b) => b.id !== breakId),
    }));
  };

  const updateBreak = (
    day: DayKey,
    breakId: string,
    field: 'start' | 'end',
    value: string
  ) => {
    updateDay(day, (d) => ({
      ...d,
      breaks: d.breaks.map((b) =>
        b.id === breakId ? { ...b, [field]: value } : b
      ),
    }));
  };

  const copyMondayToWeekdays = () => {
    const source = draft.days.monday;
    const targets: DayKey[] = ['tuesday', 'wednesday', 'thursday', 'friday'];
    setDraft((prev) => {
      const nextDays = { ...prev.days };
      for (const day of targets) {
        nextDays[day] = {
          enabled: source.enabled,
          periods: source.periods.map((p) => ({ ...p, id: generateId('p') })),
          breaks: source.breaks.map((b) => ({ ...b, id: generateId('b') })),
        };
      }
      return { ...prev, days: nextDays };
    });
  };

  // Find the next date matching previewDay for realistic slot preview
  const previewDateISO = useMemo(() => {
    const today = getTodayISO();
    for (let i = 0; i < 7; i++) {
      const iso = addDaysISO(today, i);
      if (getDayKeyFromISO(iso) === previewDay) return iso;
    }
    return today;
  }, [previewDay]);

  const previewSlots = useMemo(
    () =>
      getAvailableSlots(draft, previewDateISO, appointments, undefined, {
        ignorePastCutoff: true,
        ignoreBooked: true,
      }),
    [draft, previewDateISO, appointments]
  );

  const handleSave = () => {
    saveBarberSchedule(draft);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col justify-between gap-4 border border-black/10 bg-white p-5 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-black/55">
              Slot Length
            </label>
            <select
              value={draft.slotDurationMinutes}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  slotDurationMinutes: Number(e.target.value) as 30 | 45 | 60,
                }))
              }
              className="border border-black/20 bg-white px-3 py-1.5 font-mono text-xs focus:border-[#B8924A] focus:outline-none"
            >
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>
          <button
            type="button"
            onClick={copyMondayToWeekdays}
            className="mt-4 inline-flex items-center gap-1.5 border border-black/20 px-3 py-1.5 text-xs font-medium text-[#0D0D0F] hover:border-[#B8924A] sm:mt-5"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Monday to Tue–Fri</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center justify-center gap-2 bg-[#B8924A] px-5 py-2.5 text-xs font-semibold text-[#0D0D0F] transition-colors hover:bg-[#0D0D0F] hover:text-white"
        >
          <Save className="h-4 w-4" />
          <span>Save Schedule</span>
        </button>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Days Editor */}
        <div className="space-y-4 xl:col-span-8">
          {DAY_KEYS.map((day) => {
            const ds = draft.days[day];
            return (
              <div
                key={day}
                className={`border bg-white p-5 ${
                  ds.enabled ? 'border-black/15' : 'border-black/10 bg-[#F7F7F5]/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setPreviewDay(day)}
                      className={`font-display text-xl font-semibold transition-colors ${
                        previewDay === day ? 'text-[#8C6A28]' : 'text-[#0D0D0F]'
                      }`}
                    >
                      {DAY_LABELS[day]}
                    </button>
                    {!ds.enabled && (
                      <span className="text-xs font-semibold text-[#991B1B]">
                        UNAVAILABLE
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleDayEnabled(day)}
                    className={`border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      ds.enabled
                        ? 'border-[#0D0D0F] bg-[#0D0D0F] text-white hover:bg-[#991B1B] hover:border-[#991B1B]'
                        : 'border-[#B8924A] bg-white text-[#8C6A28] hover:bg-[#B8924A] hover:text-[#0D0D0F]'
                    }`}
                  >
                    {ds.enabled ? 'Mark Unavailable' : 'Set Available'}
                  </button>
                </div>

                {ds.enabled && (
                  <div className="mt-4 space-y-4 border-t border-black/10 pt-4">
                    {/* Available Time Periods */}
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#0D0D0F]">
                          Available Periods
                        </span>
                        <button
                          type="button"
                          onClick={() => addPeriod(day)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6A28] hover:text-[#0D0D0F]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add period</span>
                        </button>
                      </div>
                      <div className="space-y-2">
                        {ds.periods.length === 0 ? (
                          <p className="text-xs text-black/50">
                            No periods added — day will appear unavailable to customers.
                          </p>
                        ) : (
                          ds.periods.map((period) => (
                            <div
                              key={period.id}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <input
                                type="time"
                                value={period.start}
                                onChange={(e) =>
                                  updatePeriod(day, period.id, 'start', e.target.value)
                                }
                                className="border border-black/20 px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#B8924A] focus:outline-none"
                              />
                              <span className="text-xs text-black/45">to</span>
                              <input
                                type="time"
                                value={period.end}
                                onChange={(e) =>
                                  updatePeriod(day, period.id, 'end', e.target.value)
                                }
                                className="border border-black/20 px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#B8924A] focus:outline-none"
                              />
                              <span className="hidden text-xs text-black/45 sm:inline font-mono tabular-nums">
                                ({formatTime12Hour(period.start)} – {formatTime12Hour(period.end)})
                              </span>
                              <button
                                type="button"
                                onClick={() => removePeriod(day, period.id)}
                                aria-label="Remove time period"
                                className="ml-auto p-1.5 text-black/45 hover:text-[#991B1B]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Break Times */}
                    <div className="border-t border-dashed border-black/15 pt-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-black/70">
                          Break Times (excluded from customer slots)
                        </span>
                        <button
                          type="button"
                          onClick={() => addBreak(day)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-black/65 hover:text-[#0D0D0F]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add break</span>
                        </button>
                      </div>
                      <div className="space-y-2">
                        {ds.breaks.length === 0 ? (
                          <p className="text-xs text-black/45">No breaks scheduled.</p>
                        ) : (
                          ds.breaks.map((brk) => (
                            <div
                              key={brk.id}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <input
                                type="time"
                                value={brk.start}
                                onChange={(e) =>
                                  updateBreak(day, brk.id, 'start', e.target.value)
                                }
                                className="border border-black/20 bg-[#F7F7F5] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#B8924A] focus:outline-none"
                              />
                              <span className="text-xs text-black/45">to</span>
                              <input
                                type="time"
                                value={brk.end}
                                onChange={(e) =>
                                  updateBreak(day, brk.id, 'end', e.target.value)
                                }
                                className="border border-black/20 bg-[#F7F7F5] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#B8924A] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => removeBreak(day, brk.id)}
                                aria-label="Remove break"
                                className="ml-auto p-1.5 text-black/45 hover:text-[#991B1B]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Live Slot Preview */}
        <aside className="xl:col-span-4">
          <div className="border border-black/10 bg-[#0D0D0F] p-6 text-white xl:sticky xl:top-24">
            <div className="flex items-center gap-2 text-xs font-medium text-[#D4B06A]">
              <Clock className="h-3.5 w-3.5" />
              <span>Customer Booking Preview</span>
            </div>
            <h3 className="mt-2 font-display text-2xl font-semibold text-white">
              {DAY_LABELS[previewDay]}
            </h3>
            <div className="mt-3 flex flex-wrap gap-1">
              {DAY_KEYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setPreviewDay(day)}
                  className={`px-2 py-1 text-[11px] font-medium ${
                    previewDay === day
                      ? 'bg-[#B8924A] text-[#0D0D0F]'
                      : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  {day.slice(0, 3).toUpperCase()}
                </button>
              ))}
            </div>

            <div className="mt-5 border-t border-white/10 pt-4">
              {previewSlots.length === 0 ? (
                <p className="text-xs text-white/55">
                  UNAVAILABLE — Customers will see no bookable times on {DAY_LABELS[previewDay]}.
                </p>
              ) : (
                <>
                  <p className="mb-3 text-xs text-white/65 tabular-nums">
                    {previewSlots.length} bookable slots ({draft.slotDurationMinutes} min each)
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {previewSlots.map((slot) => (
                      <div
                        key={slot.start}
                        className="border border-white/15 bg-white/5 px-2 py-1.5 text-center font-mono text-[11px] text-white/90 tabular-nums"
                      >
                        {slot.label}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
