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
    loginCustomer,
    registerCustomer,
    loginBarber,
    loginAdminPassword,
    loginAdminWithGoogle,
  } = useSalon();

  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [error, setError] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  useEffect(() => {
    setError('');
    if (authModal.portal === 'customer' && authModal.mode === 'login') {
      setIdentifier('+974 6612 1190');
      setPassword('');
    } else if (authModal.portal === 'barber') {
      setIdentifier('rafiq.barber@gmail.com');
      setFullName('Rafiq Hasan');
    } else if (authModal.portal === 'admin') {
      setEmail(ADMIN_EMAIL);
      setPassword('');
    } else {
      setIdentifier('');
      setEmail('');
      setPassword('');
      setFullName('');
      setPhone('');
      setGender('Male');
    }
  }, [authModal.open, authModal.portal, authModal.mode]);

  if (!authModal.open) return null;

  const switchPortal = (portal: UserRole) => {
    openAuthModal(portal, 'login');
  };

  const handleCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res =
      authModal.mode === 'login'
        ? loginCustomer(identifier, password || undefined)
        : registerCustomer(fullName, email, phone, gender, password);
    if (!res.ok) setError(res.error || 'Could not authenticate.');
  };

  const handleBarberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginBarber(identifier, fullName);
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
              {authModal.portal === 'customer' &&
                (authModal.mode === 'login' ? 'Customer Sign In' : 'Customer Registration')}
              {authModal.portal === 'barber' && 'Barber Login'}
              {authModal.portal === 'admin' && 'Admin Console (Owner Only)'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-black/60">
              {authModal.portal === 'customer' &&
                'Sign in using your Phone Number or Gmail address.'}
              {authModal.portal === 'barber' &&
                'Sign in using your Gmail ID or Phone Number. Private details go only to Admin.'}
              {authModal.portal === 'admin' &&
                'Restricted strictly to the salon owner to view all private records and sync Google Sheets.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 border border-[#991B1B]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          {authModal.portal === 'customer' && (
            <form onSubmit={handleCustomerSubmit} className="space-y-4">
              {authModal.mode === 'login' ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                      Phone Number or Gmail ID *
                    </label>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="+974 6612 1190 or you@gmail.com"
                      className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                      Password (optional for phone preview)
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Leave blank for quick demo login"
                      className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Phone Number *</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+974 5500 0000"
                        className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Gender</label>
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
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Gmail Address (optional)</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Password (optional)</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a password"
                      className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 bg-[#061C5C] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0D0D0F]"
              >
                <span>{authModal.mode === 'login' ? 'Sign In' : 'Create Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {authModal.mode === 'login' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIdentifier('+974 6612 1190')}
                    className="border border-black/15 px-3 py-2 text-left text-xs hover:border-[#F5C518]"
                  >
                    <span className="block font-semibold">Omar Ali</span>
                    <span className="block font-mono text-[11px] text-black/50">+974 6612 1190</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIdentifier('nadia.h@gmail.com')}
                    className="border border-black/15 px-3 py-2 text-left text-xs hover:border-[#F5C518]"
                  >
                    <span className="block font-semibold">Nadia Hassan</span>
                    <span className="block truncate text-[11px] text-black/50">nadia.h@gmail.com</span>
                  </button>
                </div>
              )}

              <div className="pt-1 text-center text-xs text-black/60">
                {authModal.mode === 'login' ? (
                  <>
                    New customer?{' '}
                    <button
                      type="button"
                      onClick={() => openAuthModal('customer', 'register')}
                      className="font-semibold text-[#061C5C] hover:text-[#B8924A]"
                    >
                      Register with Phone / Gmail
                    </button>
                  </>
                ) : (
                  <>
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => openAuthModal('customer', 'login')}
                      className="font-semibold text-[#061C5C] hover:text-[#B8924A]"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            </form>
          )}

          {authModal.portal === 'barber' && (
            <form onSubmit={handleBarberSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                  Gmail ID or Phone Number *
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="yourname@gmail.com or +974 5500 0000"
                  className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                  Full Name (for first-time registration)
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 bg-[#F5C518] px-4 py-3 text-sm font-semibold text-[#061C5C] transition-colors hover:bg-[#061C5C] hover:text-white"
              >
                <span>Continue as Barber</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="border-t border-black/10 pt-3">
                <p className="mb-2 text-xs font-medium text-black/55">Demo barbers:</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { name: 'Rafiq Hasan', id: 'rafiq.barber@gmail.com' },
                    { name: 'Tariq Ahmed', id: '+974 5589 8834' },
                    { name: 'Sara Karim', id: 'sara.karim@gmail.com' },
                    { name: 'New Barber', id: '+974 5599 1234' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setIdentifier(p.id);
                        setFullName(p.name === 'New Barber' ? 'Faisal Rahman' : p.name);
                      }}
                      className="border border-black/15 px-3 py-2 text-left text-xs hover:border-[#F5C518]"
                    >
                      <span className="block font-semibold text-[#0D0D0F]">{p.name}</span>
                      <span className="block truncate font-mono text-[11px] text-black/50">{p.id}</span>
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}

          {authModal.portal === 'admin' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <GoogleSignInButton
                  onClick={handleAdminGoogle}
                  disabled={loadingGoogle}
                  label={loadingGoogle ? 'Connecting Google...' : 'Sign in with Google (Connect Sheets)'}
                  className="w-full"
                />
                <p className="text-center text-[11px] text-black/55">
                  Sign in with <span className="font-mono text-[#061C5C]">{ADMIN_EMAIL}</span> to open Admin Console with live Google Sheets sync.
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
                  <p className="text-center text-[11px] text-black/50">
                    Local preview password: <span className="font-mono">admin123</span>
                  </p>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
