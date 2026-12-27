import React, { useEffect, useState } from 'react';
import { Upload, Check, Lock, Trash2 } from 'lucide-react';
import { AVAILABLE_SKILLS, NATIONALITIES } from '../../data/seedData';
import { useSalon } from '../../context/SalonContext';
import { DAY_KEYS, DAY_SHORT_LABELS, DayKey, Gender } from '../../types/salon';
import { compressImageFile } from '../../utils/image';
import { MediaFallback } from '../shared/MediaFallback';

export const BarberOnboarding: React.FC = () => {
  const { currentBarber, saveBarberProfile, logout } = useSalon();

  const [fullName, setFullName] = useState(currentBarber?.fullName || '');
  const [phone, setPhone] = useState(currentBarber?.phone || '');
  const [gender, setGender] = useState<Gender>(currentBarber?.gender || 'Male');
  const [qid, setQid] = useState(currentBarber?.qid || '');
  const [dateOfBirth, setDateOfBirth] = useState(currentBarber?.dateOfBirth || '');
  const [nationality, setNationality] = useState(currentBarber?.nationality || 'Bangladeshi');
  const [rateQar, setRateQar] = useState(String(currentBarber?.rateQar ?? 45));
  const [bio, setBio] = useState(currentBarber?.bio || '');
  const [yearsExperience, setYearsExperience] = useState(
    String(currentBarber?.yearsExperience ?? 3)
  );
  const [position, setPosition] = useState(currentBarber?.position || 'Barber');
  const [skills, setSkills] = useState<string[]>(
    currentBarber?.skills?.length ? currentBarber.skills : ['Haircut', 'Beard Trim']
  );
  const [workingDays, setWorkingDays] = useState<DayKey[]>(
    currentBarber?.workingDays?.length
      ? currentBarber.workingDays
      : ['monday', 'tuesday', 'thursday', 'friday', 'saturday']
  );
  const [avatarUrl, setAvatarUrl] = useState(currentBarber?.avatarUrl || '');
  const [portfolioImages, setPortfolioImages] = useState<string[]>(
    currentBarber?.portfolioImages || []
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!currentBarber) return;
    if (currentBarber.fullName && !fullName) setFullName(currentBarber.fullName);
    if (currentBarber.phone && !phone) setPhone(currentBarber.phone);
    if (currentBarber.qid && !qid) setQid(currentBarber.qid);
    if (currentBarber.dateOfBirth && !dateOfBirth) setDateOfBirth(currentBarber.dateOfBirth);
    if (currentBarber.avatarUrl && !avatarUrl) setAvatarUrl(currentBarber.avatarUrl);
    if (currentBarber.portfolioImages?.length && portfolioImages.length === 0) {
      setPortfolioImages(currentBarber.portfolioImages);
    }
  }, [currentBarber?.id, currentBarber?.updatedAt]);

  if (!currentBarber) return null;

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const toggleDay = (day: DayKey) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 0.6);
      setAvatarUrl(compressed);
    } catch {
      setError('Could not process profile photo. Try a smaller JPG/PNG.');
    }
  };

  const handlePortfolioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    for (const file of files) {
      try {
        const compressed = await compressImageFile(file, 320, 0.52);
        if (compressed.length <= 120000) {
          setPortfolioImages((prev) => [...prev.slice(0, 5), compressed]);
        }
      } catch {
        // Skip unreadable image
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    if (!fullName.trim() || !phone.trim() || !qid.trim()) {
      setError('Full name, phone number, and Qatar ID (QID) are required.');
      return;
    }
    if (!dateOfBirth || !nationality.trim()) {
      setError('Date of birth and nationality are required for Admin verification.');
      return;
    }
    if (workingDays.length === 0) {
      setError('Select at least one working day.');
      return;
    }

    setSubmitting(true);
    const res = await saveBarberProfile({
      fullName,
      phone,
      gender,
      qid,
      dateOfBirth,
      nationality,
      rateQar: Number(rateQar) || 0,
      avatarUrl: avatarUrl || undefined,
      portfolioImages,
      bio,
      yearsExperience: Number(yearsExperience) || 1,
      skills,
      position,
      workingDays,
      completeOnboarding: true,
    });
    setSubmitting(false);
    if (!res.ok) setError(res.error || 'Could not save profile.');
  };

  return (
    <div className="min-h-screen bg-[#061C5C] px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-2xl border-2 border-[#F5C518] bg-white text-[#0D0D0F] shadow-2xl">
        <div className="border-b border-black/10 bg-[#F7F7F5] px-6 py-6 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#061C5C]">
                STYLE ZONE SALOON · Barber Registration
              </p>
              <h1 className="mt-1 font-display text-3xl font-semibold text-[#0D0D0F]">
                Complete Your Full Details
              </h1>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-black/65">
                <Lock className="h-3.5 w-3.5 text-[#061C5C]" />
                <span>
                  QID, Date of Birth, Nationality &amp; Gmail are PRIVATE — visible only to Admin.
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="text-xs font-medium text-black/55 hover:text-[#0D0D0F] whitespace-nowrap"
            >
              Sign out
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6 sm:p-8">
          {error && (
            <div className="border border-[#991B1B]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
              {error}
            </div>
          )}

          {/* Profile Picture */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="h-20 w-20 shrink-0 overflow-hidden border border-black/15">
              <MediaFallback
                src={avatarUrl}
                alt={fullName || 'Barber'}
                label={fullName || 'Barber'}
                variant="barber"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="space-y-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 border border-black/20 px-4 py-2 text-xs font-semibold hover:border-[#061C5C]">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Profile Picture</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              <p className="text-xs text-black/55">
                Account:{' '}
                <span className="font-mono text-[#0D0D0F]">
                  {currentBarber.email.endsWith('@phone.stylezonesaloon.com')
                    ? currentBarber.phone || 'Phone Account'
                    : currentBarber.email}
                </span>
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone Number * (Public)</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+974 5500 0000"
                className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Gender * (Public)</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full border border-black/20 bg-white px-3 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Charge Fee (QAR / Riyal) *</label>
              <input
                type="number"
                min={0}
                required
                value={rateQar}
                onChange={(e) => setRateQar(e.target.value)}
                placeholder="45"
                className="w-full border border-black/20 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#061C5C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Experience (Years)</label>
              <input
                type="number"
                min={0}
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                className="w-full border border-black/20 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#061C5C] focus:outline-none"
              />
            </div>
          </div>

          {/* Private Admin-Only Fields */}
          <div className="space-y-4 border border-[#061C5C]/20 bg-[#F7F7F5] p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#061C5C]">
              <Lock className="h-3.5 w-3.5" />
              <span>Private Verification Details (Hidden from Customers)</span>
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Qatar ID (QID) *</label>
                <input
                  type="text"
                  required
                  value={qid}
                  onChange={(e) => setQid(e.target.value)}
                  placeholder="29xxxxxxxxx"
                  className="w-full border border-black/20 bg-white px-3 py-2 font-mono text-sm tabular-nums focus:border-[#061C5C] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Date of Birth *</label>
                <input
                  type="date"
                  required
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full border border-black/20 bg-white px-3 py-2 font-mono text-xs focus:border-[#061C5C] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Nationality *</label>
                <select
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className="w-full border border-black/20 bg-white px-3 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
                >
                  {NATIONALITIES.map((nat) => (
                    <option key={nat} value={nat}>
                      {nat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Work Portfolio Pictures */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium">Sample Work Pictures (up to 6)</label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 border border-black/20 px-3 py-1.5 text-xs font-semibold hover:border-[#061C5C]">
                <Upload className="h-3.5 w-3.5" />
                <span>Add Work Photos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePortfolioUpload}
                  className="hidden"
                />
              </label>
            </div>
            {portfolioImages.length === 0 ? (
              <p className="border border-dashed border-black/20 px-4 py-5 text-center text-xs text-black/50">
                Upload photos of your best haircuts, fades, or beard trims.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {portfolioImages.map((img, i) => (
                  <div key={i} className="group relative aspect-square overflow-hidden border border-black/15">
                    <img
                      src={img}
                      alt={`Sample work ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPortfolioImages((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      aria-label="Remove photo"
                      className="absolute right-1 top-1 bg-black/75 p-1 text-white hover:bg-[#991B1B]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Salon Position</label>
            <input
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Short Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Briefly describe your specialties."
              className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium">Skills</label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_SKILLS.map((skill) => {
                const selected = skills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium ${
                      selected
                        ? 'border-[#061C5C] bg-[#061C5C] text-white'
                        : 'border-black/20 bg-white text-black/70'
                    }`}
                  >
                    {selected && <Check className="h-3 w-3 text-[#F5C518]" />}
                    <span>{skill}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium">Working Days</label>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {DAY_KEYS.map((day) => {
                const active = workingDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`border py-2 text-xs font-semibold ${
                      active
                        ? 'border-[#F5C518] bg-[#F5C518] text-[#061C5C]'
                        : 'border-black/15 bg-white text-black/60'
                    }`}
                  >
                    {DAY_SHORT_LABELS[day]}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#061C5C] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#0D0D0F] disabled:opacity-60"
          >
            {submitting
              ? 'Submitting to Admin...'
              : 'Submit Profile to Admin & Enter Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
