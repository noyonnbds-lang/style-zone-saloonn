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
    loginCustomerWithCredentials,
    registerCustomerWithCredentials,
    loginCustomerWithGoogle,
    loginBarberWithCredentials,
    registerBarberWithCredentials,
    loginBarberWithGoogle,
    loginAdminPassword,
    requestAdminPasswordReset,
    loginAdminWithGoogle,
  } = useSalon();

  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setError('');
    setInfo('');
    setBusy(false);
    setIdentifier('');
    setPassword('');
    setFullName('');
    setPhone('');
    setGender('Male');
    if (authModal.portal === 'admin') {
      setEmail(ADMIN_EMAIL);
    } else {
      setEmail('');
    }
  }, [authModal.open, authModal.portal, authModal.mode]);

  if (!authModal.open) return null;

  const switchPortal = (portal: UserRole) => {
    openAuthModal(portal, 'login');
  };

  const handleCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res =
      authModal.mode === 'login'
        ? await loginCustomerWithCredentials(identifier, password)
        : await registerCustomerWithCredentials({
            fullName,
            identifier,
            phone: phone || undefined,
            gender,
            password,
          });
    setBusy(false);
    if (!res.ok) setError(res.error || 'Customer authentication failed.');
  };

  const handleCustomerGoogle = async () => {
    setError('');
    setBusy(true);
    const res = await loginCustomerWithGoogle({
      fullName: fullName.trim() || undefined,
      phone: phone.trim() || undefined,
      gender,
    });
    setBusy(false);
    if (!res.ok) setError(res.error || 'Google Sign-In failed.');
  };

  const handleBarberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res =
      authModal.mode === 'login'
        ? await loginBarberWithCredentials(identifier, password)
        : await registerBarberWithCredentials({
            fullName,
            identifier,
            phone: phone || undefined,
            password,
          });
    setBusy(false);
    if (!res.ok) setError(res.error || 'Barber authentication failed.');
  };

  const handleBarberGoogle = async () => {
    setError('');
    setBusy(true);
    const res = await loginBarberWithGoogle({
      fullName: fullName.trim() || undefined,
      phone: phone.trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) setError(res.error || 'Google Sign-In failed.');
  };

  const handleAdminPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    const res = await loginAdminPassword(email, password);
    setBusy(false);
    if (!res.ok) setError(res.error || 'Access denied. Invalid admin credentials.');
  };

  const handleAdminReset = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    const res = await requestAdminPasswordReset(email);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Could not send reset email.');
    } else {
      setInfo(`Password setup/reset email sent to ${email.trim().toLowerCase()}. Check your inbox (and Spam), set your password, then sign in.`);
    }
  };

  const handleAdminGoogle = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    const res = await loginAdminWithGoogle();
    setBusy(false);
    if (!res.ok) setError(res.error || 'Google Sign-In failed.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account sign in"
        className="relative max-h-[92vh] w-full max-w-md overflow-y-auto border border-black/15 bg-white shadow-2xl"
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
              {authModal.portal === 'barber' &&
                (authModal.mode === 'login' ? 'Barber Sign In' : 'Barber Registration')}
              {authModal.portal === 'admin' && 'Admin Console (Owner Only)'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-black/60">
              {authModal.portal === 'customer' &&
                'Use your Phone Number or Gmail ID with a password — syncs live across all phones.'}
              {authModal.portal === 'barber' &&
                'Use your Gmail ID or Phone Number with a password. Admin approves your account before customers see you.'}
              {authModal.portal === 'admin' &&
                'Sign in with the owner Google account to view live barber requests, customers, bookings & sync Google Sheets.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 border border-[#991B1B]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs leading-relaxed text-[#991B1B]">
              {error}
            </div>
          )}

          {info && (
            <div className="mb-4 border border-[#166534]/30 bg-[#F0FDF4] px-3.5 py-2.5 text-xs leading-relaxed text-[#166534]">
              {info}
            </div>
          )}

          {/* Customer Portal */}
          {authModal.portal === 'customer' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 border border-black/15 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => openAuthModal('customer', 'login')}
                  className={`py-2 transition-colors ${
                    authModal.mode === 'login'
                      ? 'bg-[#061C5C] text-white'
                      : 'text-black/60 hover:text-[#0D0D0F]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('customer', 'register')}
                  className={`py-2 transition-colors ${
                    authModal.mode === 'register'
                      ? 'bg-[#061C5C] text-white'
                      : 'text-black/60 hover:text-[#0D0D0F]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleCustomerSubmit} className="space-y-3">
                {authModal.mode === 'register' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                        Full Name *
                      </label>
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
                        <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                          Gender
                        </label>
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
                        <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                          Phone (optional if Gmail)
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+974 5500 0000"
                          className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Phone Number or Gmail ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="+974 5500 0000 or you@gmail.com"
                    className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                    Password * {authModal.mode === 'register' && '(min 6 characters)'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 bg-[#061C5C] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0D0D0F] disabled:opacity-60"
                >
                  <span>
                    {busy
                      ? 'Please wait...'
                      : authModal.mode === 'login'
                      ? 'Sign In'
                      : 'Create Customer Account'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="relative border-t border-black/10 pt-4">
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-white px-2 text-[11px] text-black/45">
                  or continue with Google
                </span>
                <GoogleSignInButton
                  onClick={handleCustomerGoogle}
                  disabled={busy}
                  label="Continue with Google"
                  className="w-full"
                />
              </div>
            </div>
          )}

          {/* Barber Portal */}
          {authModal.portal === 'barber' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 border border-black/15 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => openAuthModal('barber', 'login')}
                  className={`py-2 transition-colors ${
                    authModal.mode === 'login'
                      ? 'bg-[#061C5C] text-white'
                      : 'text-black/60 hover:text-[#0D0D0F]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('barber', 'register')}
                  className={`py-2 transition-colors ${
                    authModal.mode === 'register'
                      ? 'bg-[#061C5C] text-white'
                      : 'text-black/60 hover:text-[#0D0D0F]'
                  }`}
                >
                  New Barber Account
                </button>
              </div>

              <form onSubmit={handleBarberSubmit} className="space-y-3">
                {authModal.mode === 'register' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#0D0D0F]">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                    />
                  </div>
                )}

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
                    Password * {authModal.mode === 'register' && '(min 6 characters)'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full border border-black/20 px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 bg-[#F5C518] px-4 py-3 text-sm font-semibold text-[#061C5C] transition-colors hover:bg-[#061C5C] hover:text-white disabled:opacity-60"
                >
                  <span>
                    {busy
                      ? 'Please wait...'
                      : authModal.mode === 'login'
                      ? 'Sign In as Barber'
                      : 'Create Barber Account'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="relative border-t border-black/10 pt-4">
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-white px-2 text-[11px] text-black/45">
                  or continue with Google
                </span>
                <GoogleSignInButton
                  onClick={handleBarberGoogle}
                  disabled={busy}
                  label="Sign in with Google as Barber"
                  className="w-full"
                />
              </div>
            </div>
          )}

          {/* Admin Portal */}
          {authModal.portal === 'admin' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <GoogleSignInButton
                  onClick={handleAdminGoogle}
                  disabled={busy}
                  label={
                    busy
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
                    disabled={busy}
                    className="flex w-full items-center justify-center gap-2 bg-[#061C5C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0D0D0F] disabled:opacity-60"
                  >
                    <span>{busy ? 'Verifying admin access...' : 'Sign In to Admin Console'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAdminReset()}
                    className="w-full py-1.5 text-center text-[11px] font-semibold text-[#061C5C] underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    Set / Reset Admin Password via Email
                  </button>
                  <p className="text-center text-[11px] text-black/50">
                    Protected by Firebase Auth &amp; Firestore security rules. Only verified owner or <span className="font-mono">/admins</span> accounts are allowed.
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
