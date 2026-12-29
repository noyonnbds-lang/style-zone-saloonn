import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { app } from './firebase';

export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export function getBrowserNotificationPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as PushPermissionState;
}

/**
 * Requests browser notification permission and, when Firebase Cloud Messaging
 * + VITE_FIREBASE_VAPID_KEY are configured, attempts to register the FCM
 * service worker and obtain a Web Push registration token.
 * Gracefully falls back to foreground browser notifications + in-app alerts.
 */
export async function requestBrowserPushPermission(): Promise<{
  permission: PushPermissionState;
  fcmToken: string | null;
  note?: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      permission: 'unsupported',
      fcmToken: null,
      note: 'This browser does not support push notifications. In-app notifications remain active.',
    };
  }

  const permission = (await Notification.requestPermission()) as PushPermissionState;
  if (permission !== 'granted') {
    return {
      permission,
      fcmToken: null,
      note:
        permission === 'denied'
          ? 'Notifications are blocked in your browser settings. In-app notifications remain active.'
          : 'Notification permission dismissed. You can enable it anytime.',
    };
  }

  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
  try {
    const fcmSupported = await isSupported().catch(() => false);
    if (!fcmSupported) {
      return {
        permission: 'granted',
        fcmToken: null,
        note: 'Browser alerts enabled while the app is open. Full background push (FCM) is not supported in this browser.',
      };
    }

    if (!vapidKey || !vapidKey.trim()) {
      return {
        permission: 'granted',
        fcmToken: null,
        note: 'Browser alerts enabled while the app is open. Add VITE_FIREBASE_VAPID_KEY and a server sender to enable closed-app FCM push.',
      };
    }

    let swReg: ServiceWorkerRegistration | undefined;
    if ('serviceWorker' in navigator) {
      swReg = await navigator.serviceWorker
        .register('/firebase-messaging-sw.js')
        .catch(() => undefined);
    }

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: vapidKey.trim(),
      serviceWorkerRegistration: swReg,
    }).catch(() => '');

    return {
      permission: 'granted',
      fcmToken: token || null,
      note: token
        ? 'Push notifications enabled via Firebase Cloud Messaging.'
        : 'Browser alerts enabled while the app is open.',
    };
  } catch {
    return {
      permission: 'granted',
      fcmToken: null,
      note: 'Browser alerts enabled while the app is open. In-app notifications remain active.',
    };
  }
}

export function showForegroundBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/favicon.ico',
      tag: `style-zone-${Date.now()}`,
    });
  } catch {
    // Ignore restricted notification environments (e.g. embedded iframes / mobile browsers)
  }
}
