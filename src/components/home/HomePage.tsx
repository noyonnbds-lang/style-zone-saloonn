import React, { useMemo, useState } from 'react';
import {
  Menu,
  X,
  Scissors,
  User,
  Search,
  Clock,
  MapPin,
  Phone,
  ArrowRight,
  ChevronDown,
  Shield,
  Calendar,
  ExternalLink,
  Star,
} from 'lucide-react';
import { HERO_IMAGE } from '../../data/seedData';
import { useSalon } from '../../context/SalonContext';
import { BarberProfile, DAY_KEYS, DAY_LABELS } from '../../types/salon';
import {
  formatAvailableDaysSummary,
  formatHoursSummary,
  formatTime12Hour,
} from '../../utils/schedule';
import {
  buildServiceCatalog,
  getBarberServices,
  RATING_LABELS,
} from '../../utils/barberServices';
import { BrandLogo } from '../shared/BrandLogo';
import { MediaFallback } from '../shared/MediaFallback';
import { StarRatingBadge } from '../shared/StarRating';

export const HomePage: React.FC = () => {
  const {
    barbers,
    schedules,
    services,
    reviews,
    currentUser,
    setRoute,
    openAuthModal,
    jumpToBooking,
    submitContactMessage,
  } = useSalon();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loginMenuOpen, setLoginMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'All' | 'Male' | 'Female'>('All');
  const [selectedBarber, setSelectedBarber] = useState<BarberProfile | null>(null);

  // Contact form
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSent, setContactSent] = useState(false);

  const approvedBarbers = useMemo(
    () =>
      barbers.filter(
        (b) => b.approvalStatus === 'approved' && b.profileCompleted && b.isActive
      ),
    [barbers]
  );

  const filteredBarbers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedBarbers.filter((b) => {
      const matchSearch =
        !q ||
        b.fullName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.skills.some((s) => s.toLowerCase().includes(q));
      const matchGender = genderFilter === 'All' || b.gender === genderFilter;
      return matchSearch && matchGender;
    });
  }, [approvedBarbers, searchQuery, genderFilter]);

  const serviceCatalog = useMemo(
    () => buildServiceCatalog(approvedBarbers, services),
    [approvedBarbers, services]
  );

  const handleGoToPortal = () => {
    if (!currentUser) return;
    if (currentUser.role === 'admin') setRoute('admin');
    else if (currentUser.role === 'customer') setRoute('customer');
    else setRoute('barber');
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;
    await submitContactMessage({
      name: contactName.trim(),
      email: contactEmail.trim(),
      phone: contactPhone.trim(),
      subject: contactSubject.trim() || 'General inquiry',
      message: contactMessage.trim(),
    });
    setContactName('');
    setContactEmail('');
    setContactPhone('');
    setContactSubject('');
    setContactMessage('');
    setContactSent(true);
    window.setTimeout(() => setContactSent(false), 5000);
  };

  return (
    <div className="min-h-screen bg-white text-[#0D0D0F]">
      {/* Top Bar — 3-Zone Contract with Style ZONE SALOON branding */}
      <header className="sticky top-0 z-40 border-b border-[#F5C518]/30 bg-[#061C5C]/98 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-4 py-3 sm:px-8">
          <a href="#home" className="shrink-0">
            <BrandLogo variant="compact" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/85">
            <a href="#home" className="transition-colors hover:text-[#F5C518] whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#barbers" className="transition-colors hover:text-[#F5C518] whitespace-nowrap shrink-0">
              Our Barbers
            </a>
            <a href="#services" className="transition-colors hover:text-[#F5C518] whitespace-nowrap shrink-0">
              Services
            </a>
            <a href="#about" className="transition-colors hover:text-[#F5C518] whitespace-nowrap shrink-0">
              About Us
            </a>
            <a href="#contact" className="transition-colors hover:text-[#F5C518] whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <button
                onClick={handleGoToPortal}
                className="bg-[#F5C518] px-4 py-2 text-xs font-bold text-[#061C5C] transition-colors hover:bg-white whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </button>
            ) : (
              <div className="relative hidden sm:block">
                <button
                  onClick={() => setLoginMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 bg-[#F5C518] px-4 py-2 text-xs font-bold text-[#061C5C] transition-colors hover:bg-white whitespace-nowrap shrink-0"
                >
                  <span>Sign In</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {loginMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setLoginMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-11 z-40 w-52 border border-black/15 bg-white py-1 shadow-xl">
                      <button
                        onClick={() => {
                          setLoginMenuOpen(false);
                          openAuthModal('customer', 'login');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-[#0D0D0F] hover:bg-[#F7F7F5]"
                      >
                        <User className="h-3.5 w-3.5 text-[#061C5C]" />
                        <span>Customer Login</span>
                      </button>
                      <button
                        onClick={() => {
                          setLoginMenuOpen(false);
                          openAuthModal('barber', 'login');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-[#0D0D0F] hover:bg-[#F7F7F5]"
                      >
                        <Scissors className="h-3.5 w-3.5 text-[#061C5C]" />
                        <span>Barber Login</span>
                      </button>
                      <div className="my-1 border-t border-black/10" />
                      <button
                        onClick={() => {
                          setLoginMenuOpen(false);
                          openAuthModal('admin', 'login');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-black/70 hover:bg-[#F7F7F5]"
                      >
                        <Shield className="h-3.5 w-3.5 text-black/55" />
                        <span>Admin (Owner Only)</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile menu"
              className="flex h-10 w-10 items-center justify-center border border-white/25 text-white md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/15 bg-[#041340] px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-1 text-sm text-white/90">
              {[
                { label: 'Home', href: '#home' },
                { label: 'Our Barbers', href: '#barbers' },
                { label: 'Services', href: '#services' },
                { label: 'About Us', href: '#about' },
                { label: 'Contact', href: '#contact' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-2 py-2.5 hover:text-[#F5C518]"
                >
                  {link.label}
                </a>
              ))}
              <div className="my-2 flex flex-col gap-2 border-t border-white/15 pt-3">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('customer', 'login');
                  }}
                  className="bg-[#F5C518] px-4 py-2.5 text-left text-xs font-bold text-[#061C5C]"
                >
                  Customer Login
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('barber', 'login');
                  }}
                  className="border border-white/30 px-4 py-2.5 text-left text-xs font-semibold text-white"
                >
                  Barber Login
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('admin', 'login');
                  }}
                  className="px-2 py-2 text-left text-xs text-white/70 hover:text-white"
                >
                  Admin (Owner Only)
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section with authentic uploaded Style ZONE SALOON logo banner */}
      <section
        id="home"
        className="relative flex min-h-[600px] items-center bg-[#041340] text-white sm:min-h-[660px]"
      >
        <div className="absolute inset-0 overflow-hidden">
          <MediaFallback
            src={HERO_IMAGE}
            alt="STYLE ZONE SALOON interior"
            variant="hero"
            label="STYLE ZONE SALOON"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#041340]/95 via-[#061C5C]/80 to-[#0D0D0F]/55" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[1280px] px-4 py-14 sm:px-8 sm:py-20">
          <div className="max-w-2xl">
            {/* Uploaded Logo Banner */}
            <BrandLogo variant="banner" className="mb-7 max-w-xl" />

            <p className="text-base font-semibold tracking-wide text-[#F5C518] sm:text-lg">
              Congratulations! Our Style Zone Saloon
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold leading-[1.12] tracking-tight text-white sm:text-5xl">
              Book your barber by date, time and services
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              We are dedicated to providing professional grooming, haircuts, hairstyling, and premium beauty services. Our experienced barbers focus on quality, comfort, and customer satisfaction.
            </p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80">
              Book your appointment easily, choose your preferred barber, and enjoy a professional grooming experience.
            </p>

            <div className="mt-9 grid gap-4 sm:grid-cols-2">
              <button
                onClick={() =>
                  currentUser?.role === 'customer'
                    ? setRoute('customer')
                    : openAuthModal('customer', 'login')
                }
                className="group flex flex-col items-start border-2 border-[#F5C518] bg-[#F5C518] p-5 text-left text-[#061C5C] transition-colors hover:bg-white hover:border-white"
              >
                <div className="flex w-full items-center justify-between">
                  <User className="h-5 w-5" strokeWidth={2} />
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
                <span className="mt-3 font-display text-xl font-bold">CUSTOMER</span>
                <span className="mt-1 text-xs font-medium text-[#061C5C]/85">
                  Login with Phone or Gmail &amp; book your slot
                </span>
              </button>

              <button
                onClick={() =>
                  currentUser?.role === 'barber'
                    ? setRoute('barber')
                    : openAuthModal('barber', 'login')
                }
                className="group flex flex-col items-start border-2 border-white/40 bg-[#041340]/75 p-5 text-left text-white backdrop-blur-xs transition-colors hover:border-[#F5C518]"
              >
                <div className="flex w-full items-center justify-between">
                  <Scissors className="h-5 w-5 text-[#F5C518]" strokeWidth={2} />
                  <ArrowRight className="h-4 w-4 text-[#F5C518] transition-transform group-hover:translate-x-1" />
                </div>
                <span className="mt-3 font-display text-xl font-bold">BARBER</span>
                <span className="mt-1 text-xs text-white/80">
                  Login with Gmail or Phone · Update profile, fee &amp; hours
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Our Barbers Section — STRICT PRIVACY: ONLY Name, Gender, Phone, Availability, Fee QAR, Photos */}
      <section id="barbers" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-8 sm:py-24">
        <div className="flex flex-col justify-between gap-6 border-b border-black/10 pb-8 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[#061C5C]">Our Barbers</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[#0D0D0F] sm:text-4xl">
              Public barber profiles &amp; live availability
            </h2>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search barber or skill..."
                aria-label="Search barbers"
                className="w-full border border-black/20 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#061C5C] focus:outline-none sm:w-56"
              />
            </div>

            <div className="flex gap-1">
              {(['All', 'Male', 'Female'] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setGenderFilter(g)}
                  className={`px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    genderFilter === g
                      ? 'bg-[#061C5C] text-white'
                      : 'bg-[#F7F7F5] text-black/70 hover:text-[#061C5C]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredBarbers.length === 0 ? (
          <div className="mt-10 border border-dashed border-black/20 bg-[#F7F7F5] px-6 py-14 text-center">
            <Scissors className="mx-auto h-7 w-7 text-[#061C5C]/40" />
            <p className="mt-3 font-display text-xl font-semibold text-[#0D0D0F]">
              {approvedBarbers.length === 0
                ? 'Approved barbers will appear here soon'
                : 'No barbers match your search or filter'}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-black/60">
              {approvedBarbers.length === 0
                ? 'Barbers appear automatically after completing their profile and receiving Admin approval.'
                : 'Try clearing your search or selecting "All".'}
            </p>
          </div>
        ) : (
        <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filteredBarbers.map((barber) => {
            const sched = schedules[barber.id];
            return (
              <article
                key={barber.id}
                className="flex h-full flex-col border border-black/10 bg-white"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#0D0D0F]">
                  <MediaFallback
                    src={barber.avatarUrl}
                    alt={barber.fullName}
                    label={barber.fullName}
                    variant="barber"
                    className="h-full w-full object-cover object-top"
                  />
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-2xl font-semibold text-[#0D0D0F]">
                      {barber.fullName}
                    </h3>
                    <span className="font-mono text-sm font-semibold text-[#061C5C] tabular-nums whitespace-nowrap">
                      {barber.rateQar} QAR
                    </span>
                  </div>

                  {/* Strict Public Metadata: Gender · Phone + Real Star Rating */}
                  <p className="mt-1.5 text-xs text-black/70">
                    <span>Gender: <strong className="text-[#0D0D0F]">{barber.gender}</strong></span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{barber.phone}</span>
                  </p>
                  <div className="mt-2">
                    <StarRatingBadge
                      rating={barber.rating}
                      count={barber.reviewCount}
                      size="sm"
                    />
                  </div>

                  {/* Work Portfolio Strip */}
                  {barber.portfolioImages?.length > 0 && (
                    <div className="mt-4 flex gap-2">
                      {barber.portfolioImages.slice(0, 3).map((img, i) => (
                        <div key={i} className="h-14 w-14 overflow-hidden border border-black/10">
                          <img
                            src={img}
                            alt={`${barber.fullName} work sample ${i + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {(() => {
                    const offered = getBarberServices(barber, services);
                    if (offered.length === 0) return null;
                    return (
                      <div className="mt-4 space-y-1 border-t border-black/10 pt-3">
                        <p className="text-[11px] font-semibold text-black/50">
                          Services &amp; Price (QAR)
                        </p>
                        {offered.slice(0, 4).map((svc) => (
                          <div
                            key={svc.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-[#0D0D0F]">{svc.name}</span>
                            <span className="shrink-0 font-mono font-semibold text-[#061C5C] tabular-nums">
                              {svc.price} QAR
                            </span>
                          </div>
                        ))}
                        {offered.length > 4 && (
                          <p className="text-[11px] text-black/45">
                            +{offered.length - 4} more services when booking
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  <div className="mt-4 flex-1 space-y-1.5 border-t border-black/10 pt-4 text-xs text-black/65">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-black/50">
                        <Calendar className="h-3.5 w-3.5" />
                        Available Days
                      </span>
                      <span className="font-medium text-[#0D0D0F]">
                        {formatAvailableDaysSummary(sched)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-black/50">
                        <Clock className="h-3.5 w-3.5" />
                        Hours
                      </span>
                      <span className="font-mono text-[#0D0D0F] tabular-nums">
                        {formatHoursSummary(sched)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setSelectedBarber(barber)}
                      className="border border-black/20 px-4 py-2.5 text-xs font-semibold text-[#0D0D0F] hover:border-[#061C5C]"
                    >
                      Availability
                    </button>
                    <button
                      onClick={() => jumpToBooking(barber.id)}
                      className="bg-[#061C5C] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#F5C518] hover:text-[#061C5C]"
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </section>

      {/* Services Section (QAR) */}
      <section id="services" className="bg-[#0D0D0F] py-16 text-white sm:py-24">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
          <div className="flex flex-col justify-between gap-4 border-b border-white/15 pb-8 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-[#F5C518]">Services &amp; Pricing</p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-white sm:text-4xl">
                Transparent rates in Qatari Riyal (QAR)
              </h2>
            </div>
            <button
              onClick={() => jumpToBooking()}
              className="inline-flex items-center gap-2 self-start bg-[#F5C518] px-5 py-2.5 text-xs font-bold text-[#061C5C] hover:bg-white sm:self-auto"
            >
              <span>Book Appointment</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {serviceCatalog.length === 0 ? (
            <div className="mt-10 border border-dashed border-white/20 bg-[#16161A] px-6 py-14 text-center">
              <Scissors className="mx-auto h-7 w-7 text-[#F5C518]/60" />
              <p className="mt-3 font-display text-xl font-semibold text-white">
                Services menu is being updated
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-white/65">
                Services and QAR prices will appear here as barbers configure their profiles.
              </p>
            </div>
          ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {serviceCatalog.map((entry) => {
              const priceLabel =
                entry.minPrice === entry.maxPrice
                  ? `${entry.minPrice} QAR`
                  : `${entry.minPrice}–${entry.maxPrice} QAR`;
              return (
                <div
                  key={entry.key}
                  className="flex flex-col border border-white/12 bg-[#16161A]"
                >
                  {entry.imageUrl && (
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#0D0D0F]">
                      <MediaFallback
                        src={entry.imageUrl}
                        alt={entry.name}
                        label={entry.name}
                        variant="service"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-xl font-semibold text-white">
                        {entry.name}
                      </h3>
                      <span className="shrink-0 font-mono text-base font-semibold text-[#F5C518] tabular-nums">
                        {priceLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-white/55">
                      {entry.category} · <span className="font-mono tabular-nums">{entry.durationMinutes} min</span>
                    </p>
                    <p className="mt-3 flex-1 text-sm leading-relaxed text-white/75">
                      {entry.description}
                    </p>
                    {entry.providers.length > 0 && (
                      <div className="mt-3 space-y-1 border-t border-white/10 pt-3 text-xs">
                        {entry.providers.map((p) => (
                          <div
                            key={`${entry.key}-${p.barberId}`}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate text-white/80">{p.barberName}</span>
                            <span className="shrink-0 font-mono font-semibold text-[#F5C518] tabular-nums">
                              {p.price} QAR
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      onClick={() => jumpToBooking(entry.primaryBarberId, entry.serviceId)}
                      className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5C518] hover:text-white"
                    >
                      <span>Book {entry.name}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      </section>

      {/* About Us */}
      <section id="about" className="border-b border-black/10 bg-[#F7F7F5] py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#061C5C]">About STYLE ZONE SALOON</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[#0D0D0F] sm:text-4xl">
              Privacy-first booking built for Qatar salons
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-black/75">
              Every barber keeps full control over their working hours, charge fee in QAR, and sample work photos—while sensitive verification documents (QID, date of birth, nationality) stay strictly visible only to the salon Admin.
            </p>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-8 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-[#061C5C]">Contact Us</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[#0D0D0F]">
              STYLE ZONE SALOON · ستيل زون صالون
            </h2>
            <div className="mt-6 space-y-5 text-sm">
              <div className="flex items-start gap-3">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-[#061C5C]" />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
                    Contact Person
                  </p>
                  <p className="mt-0.5 font-semibold text-[#0D0D0F]">
                    Ubaidul Haque Shafiqul Islam
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#061C5C]" />
                <div className="space-y-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Phone Number
                    </p>
                    <p className="mt-0.5 font-mono text-base font-semibold text-[#0D0D0F] tabular-nums">
                      +974 5008 7523
                    </p>
                  </div>
                  <a
                    href="tel:+97450087523"
                    className="inline-flex items-center gap-2 bg-[#061C5C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#F5C518] hover:text-[#061C5C]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call +974 5008 7523</span>
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#061C5C]" />
                <div className="space-y-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Location
                    </p>
                    <p className="mt-0.5 font-semibold text-[#0D0D0F]">
                      Umm Salal Muhammed, Qatar
                    </p>
                  </div>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=Umm+Salal+Muhammed,+Qatar"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#061C5C]/25 bg-[#F7F7F5] px-3.5 py-2 text-xs font-semibold text-[#061C5C] transition-colors hover:border-[#061C5C] hover:bg-white"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Open in Google Maps</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleContactSubmit}
              className="space-y-4 border border-black/10 bg-[#F7F7F5] p-6 sm:p-8"
            >
              {contactSent && (
                <div className="border border-[#166534]/30 bg-white px-4 py-3 text-sm text-[#166534]">
                  Message sent directly to the Admin inbox.
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Full Name *"
                  className="w-full border border-black/20 bg-white px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="w-full border border-black/20 bg-white px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Phone Number (+974)"
                  className="w-full border border-black/20 bg-white px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                />
                <input
                  type="text"
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full border border-black/20 bg-white px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Write your message..."
                className="w-full border border-black/20 bg-white px-3.5 py-2.5 text-sm focus:border-[#061C5C] focus:outline-none"
              />
              <button
                type="submit"
                className="bg-[#061C5C] px-6 py-3 text-sm font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
              >
                Send Message
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#061C5C] py-10 text-white">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-8">
          <BrandLogo variant="compact" />
          <div className="flex flex-wrap gap-6 text-xs text-white/80">
            <button onClick={() => openAuthModal('customer', 'login')} className="hover:text-[#F5C518]">
              Customer Login
            </button>
            <button onClick={() => openAuthModal('barber', 'login')} className="hover:text-[#F5C518]">
              Barber Login
            </button>
            <button onClick={() => openAuthModal('admin', 'login')} className="hover:text-[#F5C518]">
              Admin (Owner Only)
            </button>
          </div>
        </div>
        <div className="mx-auto mt-6 max-w-[1280px] border-t border-white/15 px-4 pt-5 text-xs text-white/55 sm:px-8">
          &copy; {new Date().getFullYear()} STYLE ZONE SALOON (ستيل زون صالون). All rights reserved.
        </div>
      </footer>

      {/* Public Barber Profile Modal — STRICT PRIVACY: NO QID, DOB, Nationality, or Email */}
      {selectedBarber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto border border-black/15 bg-white shadow-2xl">
            <button
              onClick={() => setSelectedBarber(null)}
              aria-label="Close barber profile"
              className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center bg-white/95 text-[#0D0D0F]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="aspect-[16/10] w-full bg-[#0D0D0F]">
              <MediaFallback
                src={selectedBarber.avatarUrl}
                alt={selectedBarber.fullName}
                label={selectedBarber.fullName}
                variant="barber"
                className="h-full w-full object-cover object-top"
              />
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-3xl font-semibold text-[#0D0D0F]">
                  {selectedBarber.fullName}
                </h3>
                <span className="font-mono text-lg font-semibold text-[#061C5C] tabular-nums">
                  {selectedBarber.rateQar} QAR
                </span>
              </div>

              <p className="mt-2 text-sm text-black/75">
                Gender: <strong>{selectedBarber.gender}</strong> · Phone:{' '}
                <span className="font-mono tabular-nums">{selectedBarber.phone}</span>
              </p>
              <div className="mt-2">
                <StarRatingBadge
                  rating={selectedBarber.rating}
                  count={selectedBarber.reviewCount}
                  size="md"
                />
              </div>

              {(() => {
                const offered = getBarberServices(selectedBarber, services);
                if (offered.length === 0) return null;
                return (
                  <div className="mt-5">
                    <p className="mb-2 text-xs font-semibold text-[#0D0D0F]">
                      Services &amp; Prices (QAR)
                    </p>
                    <div className="divide-y divide-black/10 border border-black/10">
                      {offered.map((svc) => (
                        <div
                          key={svc.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0D0D0F]">{svc.name}</p>
                            {svc.description && (
                              <p className="text-[11px] text-black/55 line-clamp-1">
                                {svc.description}
                              </p>
                            )}
                          </div>
                          <div className="shrink-0 text-right font-mono tabular-nums">
                            <span className="font-semibold text-[#061C5C]">{svc.price} QAR</span>
                            <span className="ml-1.5 text-[11px] text-black/45">
                              {svc.durationMinutes}m
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {selectedBarber.portfolioImages?.length > 0 && (
                <div className="mt-5">
                  <p className="mb-2 text-xs font-semibold text-[#0D0D0F]">Work Samples</p>
                  <div className="grid grid-cols-3 gap-2">
                    {selectedBarber.portfolioImages.map((img, i) => (
                      <div key={i} className="aspect-square overflow-hidden border border-black/10">
                        <img
                          src={img}
                          alt={`Work sample ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(() => {
                const barberReviews = reviews.filter(
                  (r) => r.barberId === selectedBarber.id
                );
                return (
                  <div className="mt-6">
                    <p className="mb-2 text-xs font-semibold text-[#0D0D0F]">
                      Customer Reviews ({barberReviews.length})
                    </p>
                    {barberReviews.length === 0 ? (
                      <div className="border border-dashed border-black/15 bg-[#F7F7F5] px-4 py-4 text-xs text-black/55">
                        No reviews yet. Customers can leave verified reviews after completed bookings.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {barberReviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="border border-black/10 bg-[#F7F7F5] p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0D0D0F]">
                                {rev.customerName}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#061C5C]">
                                <Star className="h-3 w-3 fill-[#F5C518] text-[#F5C518]" />
                                {rev.rating}.0 · {RATING_LABELS[rev.rating] || ''}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-black/50">
                              {rev.serviceName} · {new Date(rev.createdAt).toLocaleDateString()}
                            </p>
                            {rev.comment && (
                              <p className="mt-1.5 text-black/80 leading-relaxed">
                                {rev.comment}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              <p className="mt-6 mb-2 text-xs font-semibold text-[#0D0D0F]">
                Available Days &amp; Hours
              </p>
              <div className="divide-y divide-black/10 border border-black/10">
                {DAY_KEYS.map((day) => {
                  const ds = schedules[selectedBarber.id]?.days[day];
                  const active = ds && ds.enabled && ds.periods.length > 0;
                  return (
                    <div
                      key={day}
                      className="flex items-center justify-between px-3.5 py-2 text-xs"
                    >
                      <span className="font-medium text-[#0D0D0F]">
                        {DAY_LABELS[day]}
                      </span>
                      {active ? (
                        <span className="font-mono text-black/75 tabular-nums">
                          {ds.periods
                            .map((p) => `${formatTime12Hour(p.start)} – ${formatTime12Hour(p.end)}`)
                            .join(', ')}
                        </span>
                      ) : (
                        <span className="text-black/40">UNAVAILABLE</span>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                onClick={() => {
                  const id = selectedBarber.id;
                  setSelectedBarber(null);
                  jumpToBooking(id);
                }}
                className="mt-6 w-full bg-[#061C5C] px-6 py-3 text-sm font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
              >
                Book Appointment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
