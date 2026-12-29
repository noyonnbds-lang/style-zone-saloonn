import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCheck,
  Clock,
  Scissors,
  User,
} from 'lucide-react';
import { AppNotification } from '../../types/salon';
import { useSalon } from '../../context/SalonContext';
import { formatTime12Hour } from '../../utils/schedule';

interface NotificationCenterProps {
  title?: string;
  subtitle?: string;
  items?: AppNotification[];
  showRecipientRole?: boolean;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  title = 'Notification Center',
  subtitle = 'Live booking confirmations, approvals, cancellations, and reschedule alerts.',
  items,
  showRecipientRole = false,
}) => {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    notificationPermission,
    enableBrowserNotifications,
  } = useSalon();
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);

  const list = items ?? notifications;
  const unreadCount = list.filter((n) => !n.isRead).length;

  const handleEnablePush = async () => {
    setRequesting(true);
    setPushMessage(null);
    const res = await enableBrowserNotifications();
    setRequesting(false);
    if (res.note) setPushMessage(res.note);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1A1A]">
            {title}
          </h1>
          <p className="text-sm text-[#555552] mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {notificationPermission !== 'granted' &&
            notificationPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={handleEnablePush}
                disabled={requesting}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#061C5C] text-white text-xs font-semibold hover:bg-[#0D2E8C] disabled:opacity-60 cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5 text-[#F5C518]" />
                {requesting ? 'Enabling...' : 'Enable Phone Alerts'}
              </button>
            )}
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E6E6E1] bg-white text-xs font-semibold text-[#061C5C] hover:bg-[#F7F7F5] cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {/* Honest Browser Push Status Banner */}
      <div className="bg-white border border-[#E6E6E1] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5 text-[#555552]">
          <BellRing
            className={`w-4 h-4 shrink-0 ${
              notificationPermission === 'granted' ? 'text-[#15803D]' : 'text-[#061C5C]'
            }`}
          />
          <span>
            {pushMessage
              ? pushMessage
              : notificationPermission === 'granted'
              ? 'Browser alerts are enabled for live booking updates while the app is open.'
              : notificationPermission === 'denied'
              ? 'Browser alerts are blocked in browser settings. In-app notifications still work in real time.'
              : notificationPermission === 'unsupported'
              ? 'Push alerts are not supported in this browser. In-app notifications work in real time.'
              : 'Tap "Enable Phone Alerts" to receive browser notifications for booking updates.'}
          </span>
        </div>
      </div>

      {/* Notifications List */}
      <div className="bg-white border border-[#E6E6E1] rounded-xl overflow-hidden">
        {list.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Bell className="w-8 h-8 text-[#C8C8C2] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#1A1A1A]">No notifications yet</p>
            <p className="text-xs text-[#7A7A76] mt-1">
              Booking confirmations, status updates, and schedule changes will appear here live.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EFEFEA]">
            {list.map((n) => (
              <li
                key={n.id}
                className={`p-4 sm:p-5 transition-colors ${
                  !n.isRead ? 'bg-[#FFFDF3]' : 'bg-white'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-[#F5C518] shrink-0" />
                      )}
                      <span className="text-sm font-bold text-[#1A1A1A]">
                        {n.title}
                      </span>
                      {showRecipientRole && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#061C5C]/10 text-[#061C5C]">
                          {n.recipientRole}
                        </span>
                      )}
                      {n.status && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F7F7F5] text-[#555552] border border-[#E6E6E1]">
                          {n.status}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#555552] leading-relaxed">
                      {n.message}
                    </p>
                    {(n.customerName || n.barberName || n.serviceName || n.date) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px] text-[#555552]">
                        {n.customerName && (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3 text-[#7A7A76]" />
                            Customer: <strong className="text-[#1A1A1A]">{n.customerName}</strong>
                          </span>
                        )}
                        {n.barberName && (
                          <span className="inline-flex items-center gap-1">
                            <Scissors className="w-3 h-3 text-[#7A7A76]" />
                            Barber: <strong className="text-[#1A1A1A]">{n.barberName}</strong>
                          </span>
                        )}
                        {n.serviceName && (
                          <span className="font-medium text-[#061C5C]">
                            {n.serviceName}
                          </span>
                        )}
                        {n.date && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Calendar className="w-3 h-3 text-[#7A7A76]" />
                            {n.date}
                          </span>
                        )}
                        {n.timeSlot && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3 h-3 text-[#7A7A76]" />
                            {formatTime12Hour(n.timeSlot)}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="text-[11px] text-[#7A7A76] font-mono tabular-nums pt-0.5">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="shrink-0 text-xs font-semibold text-[#061C5C] border border-[#E6E6E1] bg-white hover:bg-[#F7F7F5] px-3 py-1.5 rounded-lg cursor-pointer self-start"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
