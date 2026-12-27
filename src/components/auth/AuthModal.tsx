import React, { useEffect, useState } from 'react';
import { X, Scissors, User, Shield, ArrowRight } from 'lucide-react';
import { ADMIN_EMAIL } from '../../data/seedData';
import { useSalon } from '../../context/SalonContext';
import { Gender, UserRole } from '../../types/salon';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';

export const AuthModal: React.FC = () => {
  const {
    authModal,
    closeAuthModal,
    openAuthModal,
    loginCustomerWithGoogle,
    loginBarberWithGoogle,
    loginAdminPassword,
    loginAdminWithGoogle,
  } = useSalon();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [error, setError] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  useEffect(() => {
    setError('');
    setLoadingGoogle(false);
    if (authModal.portal === 'admin') {
      setEmail(ADMIN_EMAIL);
      setPassword('');
    } else {
      setFullName('');
      setPhone('');
      setGender('Male');
    }
  }, [authModal.open, authModal.portal, authModal.mode]);

  if (!authModal.open) return null;

  const switchPortal = (portal: UserRole) => {
    openAuthModal(portal, 'login');
  };

  const handleCustomerGoogle = async () => {
    setError('');
    setLoadingGoogle(true);
    const res = await loginCustomerWithGoogle({
      fullName: fullName.trim() || undefined,
      phone: phone.trim() || undefined,
      gender,
    });
    setLoadingGoogle(false);
    if (!res.ok) setError(res.error || 'Customer sign-in failed.');
  };

  const handleBarberGoogle = async () => {
    setError('');
    setLoadingGoogle(true);
    const res = await loginBarberWithGoogle({
      fullName: fullName.trim() || undefined,
      phone: phone.trim() || undefined,
    });
    setLoadingGoogle(false);
    if (!res.ok) setError(res.error || 'Barber sign-in failed.');
  };

  const handleAdminPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginAdminPassword(email, password);
    if (!res.ok) setError(res.error || 'Invalid admin credentials.');
  };

  const handleAdminGoogle = async () => {
    setError('');
    setLoadingGoogle(true);
    const res = await loginAdminWithGoogle();
    setLoadingGoogle(false);
    if (!res.ok) setError(res.error || 'Google Sign-In failed.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account sign in"
        className="relative w-full max-w-md border border-black/15 bg-white shadow-2xl"
      >
        <button
          onClick={closeAuthModal}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 p-1 text-black/50 transition-colors hover:text-[#0D0D0F]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Portal selector tabs */}
        <div className="grid grid-cols-3 border-b border-black/10 bg-[#061C5C] text-white">
          {(
            [
              { id: 'customer', label: 'Customer', Icon: User },
              { id: 'barber', label: 'Barber', Icon: Scissors },
              { id: 'admin', label: 'Admin', Icon: Shield },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = authModal.portal === id;
            return (
              <button
                key={id}
                onClick={() => switchPortal(id)}
                className={`flex items-center justify-center gap-1.5 border-b-2 px-3 py-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#F5C518] bg-white text-[#061C5C]'
                    : 'border-transparent text-white/75 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-6 sm:p-7">
          <div className="mb-5">
            <h2 className="font-display text-2xl font-semibold text-[#061C5C]">
              {authModal.portal === 'customer' && 'Customer Sign In'}
              {authModal.portal === 'barber' && 'Barber Sign In'}
              {authModal.portal === 'admin' && 'Admin Console (Owner Only)'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-black/60">
              {authModal.portal === 'customer' &&
                'Sign in with Google so your bookings sync live across all phones and devices.'}
              {authModal.portal === 'barber' &&
                'Sign in with Google to submit your full profile for Admin review. Once accepted, customers will see your profile live.'}
              {authModal.portal === 'admin' &&
                'Sign in with the owner Google account to view all live barber requests, customers, bookings, and sync Google Sheets.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 border border-[#991B1B]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          {authModal.portal === 'customer' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Full Name (optional for new account)
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className="w-full border border-black/20 px-3.5 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Phone (optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+974 5500 0000"
                    className="w-full border border-black/20 px-3.5 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full border border-black/20 bg-white px-3 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <GoogleSignInButton
                onClick={handleCustomerGoogle}
                disabled={loadingGoogle}
                label={loadingGoogle ? 'Signing in...' : 'Continue with Google'}
                className="w-full"
              />
              <p className="text-center text-[11px] text-black/55">
                You can update your phone number and profile anytime after signing in.
              </p>
            </div>
          )}

          {authModal.portal === 'barber' && (
            <div className="space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Full Name (optional)
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full border border-black/20 px-3.5 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Phone Number (optional — you can enter it in next step)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+974 5500 0000"
                    className="w-full border border-black/20 px-3.5 py-2 text-sm focus:border-[#061C5C] focus:outline-none"
                  />
                </div>
              </div>

              <GoogleSignInButton
                onClick={handleBarberGoogle}
                disabled={loadingGoogle}
                label={loadingGoogle ? 'Signing in...' : 'Sign in with Google as Barber'}
                className="w-full"
              />
              <p className="text-center text-[11px] text-black/55">
                After signing in, enter your QID, phone, gender, DOB, nationality, fee (QAR), and photos. Your request goes live to Admin for approval.
              </p>
            </div>
          )}

          {authModal.portal === 'admin' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <GoogleSignInButton
                  onClick={handleAdminGoogle}
                  disabled={loadingGoogle}
                  label={
                    loadingGoogle
                      ? 'Connecting Google...'
                      : 'Sign in with Google (Live Admin & Sheets)'
                  }
                  className="w-full"
                />
                <p className="text-center text-[11px] text-black/55">
                  Sign in with{' '}
                  <span className="font-mono text-[#061C5C]">{ADMIN_EMAIL}</span> to access
                  live barber requests, customers, bookings &amp; Google Sheets sync.
                </p>
              </div>

              <div className="relative border-t border-black/10 pt-4">
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-white px-2 text-[11px] text-black/45">
                  or password login
                </span>
                <form onSubmit={handleAdminPasswordSubmit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Admin Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 bg-[#061C5C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0D0D0F]"
                  >
                    <span>Sign In to Admin Console</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
