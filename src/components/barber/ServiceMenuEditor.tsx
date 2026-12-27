import React, { useState } from 'react';
import { Plus, Trash2, Check } from 'lucide-react';
import { BarberServiceItem } from '../../types/salon';
import { AVAILABLE_SKILLS } from '../../data/seedData';
import {
  DEFAULT_SERVICE_DURATIONS,
  makeBarberServiceId,
} from '../../utils/barberServices';

interface ServiceMenuEditorProps {
  value: BarberServiceItem[];
  defaultRateQar: number;
  onChange: (next: BarberServiceItem[]) => void;
}

export const ServiceMenuEditor: React.FC<ServiceMenuEditorProps> = ({
  value,
  defaultRateQar,
  onChange,
}) => {
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState(
    String(Math.max(10, Number(defaultRateQar) || 30))
  );
  const [customDuration, setCustomDuration] = useState('30');

  const basePrice = Math.max(0, Math.round(Number(defaultRateQar) || 30));

  const isSelected = (name: string) =>
    value.some((s) => s.name.toLowerCase() === name.toLowerCase());

  const togglePreset = (name: string) => {
    if (isSelected(name)) {
      onChange(value.filter((s) => s.name.toLowerCase() !== name.toLowerCase()));
      return;
    }
    if (value.length >= 15) return;
    onChange([
      ...value,
      {
        id: makeBarberServiceId(name),
        name,
        price: basePrice,
        durationMinutes: DEFAULT_SERVICE_DURATIONS[name] || 30,
      },
    ]);
  };

  const updateItem = (
    idx: number,
    patch: Partial<Pick<BarberServiceItem, 'price' | 'durationMinutes'>>
  ) => {
    onChange(
      value.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const removeItem = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  const handleAddCustom = () => {
    const clean = customName.trim().slice(0, 60);
    if (!clean || value.length >= 15 || isSelected(clean)) return;
    onChange([
      ...value,
      {
        id: makeBarberServiceId(clean),
        name: clean,
        price: Math.max(0, Math.round(Number(customPrice) || 0)),
        durationMinutes: Math.min(480, Math.max(5, Math.round(Number(customDuration) || 30))),
      },
    ]);
    setCustomName('');
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <label className="text-xs font-semibold text-[#0D0D0F]">
            Your Services &amp; Prices (QAR) *
          </label>
          <span className="font-mono text-[11px] text-black/50 tabular-nums">
            {value.length}/15 selected
          </span>
        </div>
        <p className="mb-2.5 text-[11px] text-black/55">
          Tap services below to select what you offer, then set how many Qatari Riyal (QAR) customers pay for each service.
        </p>
        <div className="flex flex-wrap gap-2">
          {AVAILABLE_SKILLS.map((skill) => {
            const selected = isSelected(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => togglePreset(skill)}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium transition-colors ${
                  selected
                    ? 'border-[#061C5C] bg-[#061C5C] text-white'
                    : 'border-black/20 bg-white text-black/70 hover:border-[#061C5C]'
                }`}
              >
                {selected && <Check className="h-3 w-3 text-[#F5C518]" />}
                <span>{skill}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected services price & duration rows */}
      {value.length === 0 ? (
        <div className="border border-dashed border-black/20 bg-[#F7F7F5] px-4 py-5 text-center text-xs text-black/55">
          Select at least one service above so customers can see your services and QAR prices.
        </div>
      ) : (
        <div className="divide-y divide-black/10 border border-black/15 bg-[#F7F7F5]">
          <div className="hidden grid-cols-12 gap-2 bg-white px-3 py-2 text-[11px] font-semibold text-black/55 sm:grid">
            <span className="col-span-5">Service Name</span>
            <span className="col-span-3">Price (QAR)</span>
            <span className="col-span-3">Time (min)</span>
            <span className="col-span-1 text-right" />
          </div>
          {value.map((svc, idx) => (
            <div
              key={`${svc.id}-${idx}`}
              className="grid grid-cols-12 items-center gap-2 px-3 py-2.5"
            >
              <span className="col-span-12 truncate text-xs font-semibold text-[#0D0D0F] sm:col-span-5">
                {svc.name}
              </span>
              <div className="col-span-5 flex items-center gap-1 sm:col-span-3">
                <input
                  type="number"
                  min={0}
                  max={100000}
                  aria-label={`${svc.name} price in QAR`}
                  value={svc.price}
                  onChange={(e) =>
                    updateItem(idx, {
                      price: Math.min(100000, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full border border-black/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#061C5C] focus:outline-none"
                />
                <span className="shrink-0 font-mono text-[10px] font-semibold text-[#061C5C]">
                  QAR
                </span>
              </div>
              <div className="col-span-5 flex items-center gap-1 sm:col-span-3">
                <input
                  type="number"
                  min={5}
                  max={480}
                  aria-label={`${svc.name} duration in minutes`}
                  value={svc.durationMinutes}
                  onChange={(e) =>
                    updateItem(idx, {
                      durationMinutes: Math.min(480, Math.max(5, Number(e.target.value) || 30)),
                    })
                  }
                  className="w-full border border-black/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#061C5C] focus:outline-none"
                />
                <span className="shrink-0 text-[10px] text-black/55">min</span>
              </div>
              <div className="col-span-2 text-right sm:col-span-1">
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  aria-label={`Remove ${svc.name}`}
                  className="p-1.5 text-black/45 transition-colors hover:text-[#991B1B]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add custom service */}
      <div className="grid grid-cols-12 gap-2 pt-1">
        <input
          type="text"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          placeholder="Add custom service (e.g. Keratin)"
          maxLength={60}
          className="col-span-12 border border-black/20 bg-white px-3 py-2 text-xs focus:border-[#061C5C] focus:outline-none sm:col-span-5"
        />
        <input
          type="number"
          min={0}
          max={100000}
          value={customPrice}
          onChange={(e) => setCustomPrice(e.target.value)}
          placeholder="QAR"
          className="col-span-4 border border-black/20 bg-white px-2.5 py-2 font-mono text-xs tabular-nums focus:border-[#061C5C] focus:outline-none sm:col-span-3"
        />
        <input
          type="number"
          min={5}
          max={480}
          value={customDuration}
          onChange={(e) => setCustomDuration(e.target.value)}
          placeholder="min"
          className="col-span-4 border border-black/20 bg-white px-2.5 py-2 font-mono text-xs tabular-nums focus:border-[#061C5C] focus:outline-none sm:col-span-2"
        />
        <button
          type="button"
          onClick={handleAddCustom}
          disabled={!customName.trim() || value.length >= 15}
          className="col-span-4 inline-flex items-center justify-center gap-1 border border-[#061C5C] bg-white px-2.5 py-2 text-xs font-semibold text-[#061C5C] hover:bg-[#061C5C] hover:text-white disabled:opacity-40 sm:col-span-2"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add</span>
        </button>
      </div>
    </div>
  );
};
