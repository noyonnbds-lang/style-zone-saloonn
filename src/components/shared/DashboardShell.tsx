import React, { useState } from 'react';
import {
  Bell,
  Home,
  LogOut,
  Menu,
  X,
  CheckCheck,
} from 'lucide-react';
import { useSalon } from '../../context/SalonContext';
import { BrandLogo } from './BrandLogo';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  badgeCount?: number;
}

interface DashboardShellProps {
  portalLabel: string;
  userName: string;
  userEmail: string;
  userAvatar?: string;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  pageTitle: string;
  pageSubtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  portalLabel,
  userName,
  userEmail,
  navItems,
  activeTab,
  onSelectTab,
  pageTitle,
  pageSubtitle,
  headerAction,
  children,
}) => {
  const {
    currentUser,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
    setRoute,
  } = useSalon();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const myNotifications = notifications.filter(
    (n) =>
      currentUser &&
      (n.recipientId === currentUser.id ||
        (currentUser.role === 'admin' && n.recipientRole === 'admin'))
  );
  const unreadCount = myNotifications.filter((n) => !n.isRead).length;

  const handleNavClick = (id: string) => {
    onSelectTab(id);
    setDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#061C5C] text-white">
      <div className="flex items-center justify-between border-b border-white/15 px-5 py-5">
        <button
          onClick={() => setRoute('home')}
          className="text-left transition-opacity hover:opacity-85"
        >
          <BrandLogo variant="compact" />
          <span className="mt-2 block text-[11px] font-medium text-[#F5C518]">
            {portalLabel}
          </span>
        </button>
        <button
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation menu"
          className="text-white/70 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#F5C518] text-[#061C5C] font-semibold'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                <span>{item.label}</span>
              </span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-[#061C5C] font-bold' : 'text-[#F5C518]'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/15 p-4 space-y-2">
        <div className="px-2 pb-2">
          <p className="truncate text-sm font-medium text-white">{userName}</p>
          <p className="truncate text-xs text-white/60">{userEmail}</p>
        </div>
        <button
          onClick={() => setRoute('home')}
          className="flex w-full items-center gap-3 px-3 py-2 text-left text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Home className="h-4 w-4 shrink-0" />
          <span>Back to Homepage</span>
        </button>
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 px-3 py-2 text-left text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-[#F5C518]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F7F5] text-[#0D0D0F]">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-black/10 bg-white px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center border border-black/10 text-[#0D0D0F] hover:bg-[#F7F7F5] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-semibold text-[#0D0D0F] sm:text-2xl">
                {pageTitle}
              </h1>
              {pageSubtitle && (
                <p className="hidden truncate text-xs text-black/55 sm:block">
                  {pageSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {headerAction}

            {currentUser && currentUser.role !== 'admin' && (
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="View notifications"
                  className="relative flex h-10 w-10 items-center justify-center border border-black/10 bg-white text-[#0D0D0F] transition-colors hover:border-[#B8924A]"
                >
                  <Bell className="h-4 w-4" strokeWidth={1.8} />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center bg-[#F5C518] px-1 font-mono text-[10px] font-bold text-[#061C5C] tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setNotifOpen(false)}
                    />
                    <div className="absolute right-0 top-12 z-40 w-80 max-w-[90vw] border border-black/15 bg-white shadow-xl">
                      <div className="flex items-center justify-between border-b border-black/10 px-4 py-3">
                        <span className="text-sm font-semibold text-[#0D0D0F]">
                          Notifications
                        </span>
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllNotificationsRead}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#061C5C] hover:text-[#B8924A]"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            <span>Mark all read</span>
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 divide-y divide-black/10 overflow-y-auto">
                        {myNotifications.length === 0 ? (
                          <p className="px-4 py-8 text-center text-xs text-black/50">
                            No notifications yet.
                          </p>
                        ) : (
                          myNotifications.map((n) => (
                            <button
                              key={n.id}
                              onClick={() => markNotificationRead(n.id)}
                              className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[#F7F7F5] ${
                                n.isRead ? 'bg-white' : 'bg-[#F8F4EB]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[#0D0D0F]">
                                  {n.title}
                                </span>
                                {!n.isRead && (
                                  <span className="text-[11px] font-medium text-[#8C6A28]">
                                    New
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-black/70">
                                {n.message}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
};
