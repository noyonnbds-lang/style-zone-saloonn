import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import { BarberProfile, SalonService } from '../../types/salon';
import { useSalon } from '../../context/SalonContext';
import { compressImageFile } from '../../utils/image';

const EXAMPLE_SERVICES = [
  { name: 'Haircut', price: 30, durationMinutes: 45, category: 'Hair', description: 'Precision haircut tailored to your style.' },
  { name: 'Beard Trim', price: 15, durationMinutes: 30, category: 'Beard', description: 'Clean beard shaping, line-up, and finish.' },
  { name: 'Hair Wash', price: 10, durationMinutes: 15, category: 'Hair', description: 'Refreshing shampoo wash and scalp rinse.' },
  { name: 'Hair Styling', price: 25, durationMinutes: 30, category: 'Hair', description: 'Blow-dry and modern hair styling finish.' },
  { name: 'Facial', price: 40, durationMinutes: 45, category: 'Grooming', description: 'Deep cleansing grooming facial.' },
];

interface BarberServicesManagerProps {
  barber: BarberProfile;
}

export const BarberServicesManager: React.FC<BarberServicesManagerProps> = ({
  barber,
}) => {
  const { services, addBarberService, updateBarberService, deleteBarberService } =
    useSalon();
  const fileRef = useRef<HTMLInputElement>(null);

  const myServices = useMemo(
    () =>
      services
        .filter((s) => s.barberId === barber.id)
        .sort((a, b) => a.price - b.price),
    [services, barber.id]
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('30');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [category, setCategory] = useState('Hair');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setPrice('30');
    setDurationMinutes('30');
    setCategory('Hair');
    setImageUrl(undefined);
    setIsActive(true);
    setError(null);
  };

  const startEdit = (svc: SalonService) => {
    setEditingId(svc.id);
    setName(svc.name);
    setDescription(svc.description);
    setPrice(String(svc.price));
    setDurationMinutes(String(svc.durationMinutes));
    setCategory(svc.category || 'Hair');
    setImageUrl(svc.imageUrl);
    setIsActive(svc.isActive);
    setError(null);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 0.62);
      setImageUrl(compressed);
    } catch {
      setError('Could not process that image. Please try another photo.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter a service name.');
      return;
    }
    const priceNum = Number(price);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setError('Enter a valid price in QAR.');
      return;
    }
    const durNum = Number(durationMinutes);
    if (Number.isNaN(durNum) || durNum < 5 || durNum > 480) {
      setError('Duration must be between 5 and 480 minutes.');
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      name: name.trim(),
      description: description.trim(),
      price: Math.round(priceNum),
      durationMinutes: Math.round(durNum),
      category: category.trim() || 'Hair',
      imageUrl,
      isActive,
    };
    const res = editingId
      ? await updateBarberService(editingId, payload)
      : await addBarberService(payload);
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Could not save service.');
      return;
    }
    resetForm();
  };

  const handleQuickAdd = async (preset: (typeof EXAMPLE_SERVICES)[number]) => {
    if (myServices.some((s) => s.name.toLowerCase() === preset.name.toLowerCase())) {
      return;
    }
    setSaving(true);
    await addBarberService({
      ...preset,
      isActive: true,
    });
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1A1A]">
          My Services
        </h1>
        <p className="text-sm text-[#555552] mt-1">
          Set your own services, descriptions, durations, photos, and prices in QAR.
          Active services appear immediately on your customer profile before booking.
        </p>
      </div>

      {/* Add / Edit Service Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E6E6E1] rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#EFEFEA] pb-3">
          <h2 className="font-display font-bold text-[#1A1A1A]">
            {editingId ? 'Edit Service' : 'Add a New Service'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#555552] hover:text-[#1A1A1A] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">
              Service Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Haircut, Beard Trim, Facial"
              className="w-full h-10 px-3 rounded-lg border border-[#E6E6E1] text-sm focus:border-[#061C5C] outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">
              Price (QAR) *
            </label>
            <input
              type="number"
              min={0}
              max={100000}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E6E6E1] text-sm font-mono tabular-nums focus:border-[#061C5C] outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">
              Duration (min)
            </label>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className="w-full h-10 px-2.5 rounded-lg border border-[#E6E6E1] text-sm font-mono bg-white focus:border-[#061C5C] outline-none"
            >
              {[15, 20, 30, 45, 60, 75, 90, 120].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-2.5 rounded-lg border border-[#E6E6E1] text-sm bg-white focus:border-[#061C5C] outline-none"
            >
              <option value="Hair">Hair</option>
              <option value="Beard">Beard</option>
              <option value="Grooming">Grooming</option>
              <option value="Color">Color</option>
              <option value="Package">Package</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">
            Description (optional)
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Briefly describe what is included in this service..."
            className="w-full p-3 rounded-lg border border-[#E6E6E1] text-sm focus:border-[#061C5C] outline-none resize-none"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
          <div className="flex items-center gap-3 flex-wrap">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            {imageUrl ? (
              <div className="flex items-center gap-2">
                <img
                  src={imageUrl}
                  alt="Service preview"
                  className="w-11 h-11 rounded-lg object-cover border border-[#E6E6E1]"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl(undefined)}
                  className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                >
                  Remove photo
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E6E6E1] bg-[#F7F7F5] text-xs font-semibold text-[#1A1A1A] hover:bg-[#EFEFEA] cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#061C5C]" />
                Upload Photo (Optional)
              </button>
            )}
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1A1A1A] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#061C5C]"
              />
              Active (visible to customers)
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-5 h-10 rounded-lg bg-[#061C5C] text-white text-sm font-semibold hover:bg-[#0D2E8C] disabled:opacity-60 cursor-pointer"
          >
            {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {saving
              ? 'Saving...'
              : editingId
              ? 'Save Changes'
              : 'Add Service'}
          </button>
        </div>

        {error && (
          <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
            {error}
          </p>
        )}
      </form>

      {/* Quick Example Templates */}
      <div className="bg-white border border-[#E6E6E1] rounded-xl p-4 sm:p-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#7A7A76] mb-3">
          Quick Add Example Services (Edit prices anytime)
        </div>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_SERVICES.map((preset) => {
            const exists = myServices.some(
              (s) => s.name.toLowerCase() === preset.name.toLowerCase()
            );
            return (
              <button
                key={preset.name}
                type="button"
                disabled={exists || saving}
                onClick={() => handleQuickAdd(preset)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  exists
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] cursor-default'
                    : 'border-[#E6E6E1] bg-[#F7F7F5] text-[#061C5C] hover:border-[#061C5C] cursor-pointer'
                }`}
              >
                {exists ? '✓ ' : '+ '}
                {preset.name} — {preset.price} QAR
              </button>
            );
          })}
        </div>
      </div>

      {/* My Services List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-[#1A1A1A]">
            Your Saved Services ({myServices.length})
          </h2>
          {myServices.length === 0 && (
            <span className="text-xs text-[#7A7A76]">
              Currently using your profile service menu until you add services here.
            </span>
          )}
        </div>

        {myServices.length === 0 ? (
          <div className="bg-white border border-dashed border-[#D6D6D1] rounded-xl p-8 text-center">
            <Scissors className="w-8 h-8 text-[#C8C8C2] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#1A1A1A]">
              No custom services added yet
            </p>
            <p className="text-xs text-[#7A7A76] mt-1">
              Use the form or quick-add buttons above to publish your services and individual QAR prices.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myServices.map((svc) => (
              <div
                key={svc.id}
                className={`bg-white border rounded-xl p-4 flex gap-4 transition-colors ${
                  svc.isActive
                    ? 'border-[#E6E6E1]'
                    : 'border-[#E6E6E1] opacity-65 bg-[#FAFAF8]'
                }`}
              >
                {svc.imageUrl ? (
                  <img
                    src={svc.imageUrl}
                    alt={svc.name}
                    className="w-16 h-16 rounded-lg object-cover border border-[#E6E6E1] shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-[#061C5C]/5 border border-[#E6E6E1] flex items-center justify-center shrink-0">
                    <Scissors className="w-6 h-6 text-[#061C5C]" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-[#1A1A1A] truncate">
                        {svc.name}
                      </h3>
                      <div className="flex items-center gap-2 text-[11px] text-[#7A7A76]">
                        <span>{svc.category}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="w-3 h-3" /> {svc.durationMinutes} min
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-sm text-[#061C5C] tabular-nums">
                        {svc.price} QAR
                      </div>
                      <span
                        className={`text-[10px] font-semibold uppercase ${
                          svc.isActive ? 'text-[#15803D]' : 'text-[#7A7A76]'
                        }`}
                      >
                        {svc.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  {svc.description && (
                    <p className="text-xs text-[#555552] line-clamp-2">
                      {svc.description}
                    </p>
                  )}
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => startEdit(svc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E6E6E1] text-xs font-semibold text-[#061C5C] hover:bg-[#F7F7F5] cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void updateBarberService(svc.id, { isActive: !svc.isActive })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E6E6E1] text-xs font-semibold text-[#555552] hover:bg-[#F7F7F5] cursor-pointer"
                    >
                      {svc.isActive ? (
                        <>
                          <EyeOff className="w-3 h-3" /> Pause
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" /> Activate
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteBarberService(svc.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#FECACA] text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
