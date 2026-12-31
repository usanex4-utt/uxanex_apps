import { api } from "../api/client";

import { initializeApp, getApps } from "firebase/app";

import { deleteToken, getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";

// ========================================================
// FIREBASE CONFIG
// IMPORTANT: Same config must be used in service worker.
// ========================================================

const firebaseConfig = {
  apiKey: "AIzaSyByvYryRdb9ZtaaAWJ2jUh7oTvFP47ZFqc",
  projectId: "utanex-baabc",
  messagingSenderId: "751559854301",
  appId: "1:751559854301:web:91c51199b5c43d50f63334",
};

const VAPID_KEY =
  "BIYOGAGRjTkWHM83SQWW3H9cd2mdgTQjbwDPNmUFe2cOxPm14hk0FWb7K2QRyi2VvwrUKJnoRv369pCJXEJUQeA";

const SERVICE_WORKER_PATH = "/firebase-messaging-sw.js";

let messagingInstance = null;
let unsubscribeForeground = null;
let registrationPromise = null;
let serviceWorkerRegistration = null;
let registeredToken = null;

// ========================================================
// FIREBASE APP
// ========================================================

function getFirebaseApp() {
  const existingApp = getApps().find((app) => app.options.projectId === firebaseConfig.projectId);

  return existingApp || initializeApp(firebaseConfig);
}

// ========================================================
// BROWSER SUPPORT
// ========================================================

async function checkBrowserSupport() {
  if (typeof window === "undefined") return false;
  if (typeof navigator === "undefined") return false;

  if (!("Notification" in window)) {
    console.warn("[web-push] Notifications not supported");
    return false;
  }

  if (!("serviceWorker" in navigator)) {
    console.warn("[web-push] Service Worker not supported");
    return false;
  }

  if (!window.isSecureContext) {
    console.warn("[web-push] HTTPS or localhost is required");
    return false;
  }

  try {
    return await isSupported();
  } catch (error) {
    console.warn("[web-push] Support check failed:", error);
    return false;
  }
}

// ========================================================
// SERVICE WORKER REGISTRATION
// ========================================================

async function registerServiceWorker() {
  if (registrationPromise) {
    return registrationPromise;
  }

  registrationPromise = (async () => {
    const registration = await navigator.serviceWorker.register(SERVICE_WORKER_PATH, {
      scope: "/",
    });

    await navigator.serviceWorker.ready;

    serviceWorkerRegistration = registration;

    return registration;
  })();

  try {
    return await registrationPromise;
  } catch (error) {
    registrationPromise = null;
    throw error;
  }
}

// ========================================================
// BACKEND TOKEN REGISTRATION
// ========================================================

async function registerTokenOnBackend(token) {
  try {
    await api("/api/notifications/register-token", {
      method: "POST",
      body: {
        fcm_token: token,
        device_type: "web",
      },
    });

    return true;
  } catch (error) {
    console.error("[web-push] Backend token registration failed:", error?.message || error);

    return false;
  }
}

// ========================================================
// FOREGROUND NOTIFICATION LISTENER
// ========================================================

function setupForegroundNotifications(messaging) {
  if (unsubscribeForeground) {
    unsubscribeForeground();
    unsubscribeForeground = null;
  }

  unsubscribeForeground = onMessage(messaging, async (payload) => {
    const title = payload.notification?.title || payload.data?.title || "USANEX";

    const isPhotoMessage = ["chat", "message"].includes(payload.data?.type) && ["image", "photo"].includes(String(payload.data?.media_type || payload.data?.attachment_type || "").toLowerCase());
    const body = isPhotoMessage ? "Send a photo" : payload.notification?.body || payload.data?.body || "You have a new notification.";

    if (Notification.permission !== "granted") return;

    // The app on screen already shows chat messages itself.
    const isChat = ["chat", "message_reaction"].includes(payload.data?.type);
    if (isChat && document.visibilityState === "visible") return;

    const registration = serviceWorkerRegistration || (await navigator.serviceWorker.ready);

    const isIncomingCall = payload.data?.type === "incoming_call";

    await registration.showNotification(title, {
      body,
      icon: "/utanexa-logo.png",
      badge: "/utanexa-logo.png",
      tag: isIncomingCall
        ? `incoming-call-${payload.data?.call_id || "active"}`
        : payload.data?.notification_id || undefined,
      vibrate: isIncomingCall ? [500, 300, 500, 300, 1000] : [200],
      requireInteraction: isIncomingCall,
      data: {
        ...payload.data,
        url: isIncomingCall ? "/call" : payload.data?.url || "/",
      },
    });
  });
}

// ========================================================
// REGISTER WEB PUSH
// Call this function from a user click.
// ========================================================

export async function registerForWebPushNotifications() {
  try {
    const supported = await checkBrowserSupport();

    if (!supported) {
      console.warn("[web-push] Browser is not supported");
      return null;
    }

    let permission = Notification.permission;

    // Permission request should happen after a user gesture.
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }

    if (permission !== "granted") {
      console.warn("[web-push] Permission not granted:", permission);
      return null;
    }

    const registration = await registerServiceWorker();

    const app = getFirebaseApp();

    if (!messagingInstance) {
      messagingInstance = getMessaging(app);
    }

    // Attach listener before returning.
    setupForegroundNotifications(messagingInstance);

    const token = await getToken(messagingInstance, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      console.warn("[web-push] No FCM token received");
      return null;
    }

    registeredToken = token;

    const saved = await registerTokenOnBackend(token);

    if (!saved) {
      console.warn("[web-push] Token could not be saved on backend");
      return null;
    }

    return token;
  } catch (error) {
    console.error("[web-push] Registration failed:", error);
    return null;
  }
}

// ========================================================
// UNREGISTER WEB PUSH
// ========================================================

export async function unregisterWebPushNotifications() {
  if (unsubscribeForeground) {
    unsubscribeForeground();
    unsubscribeForeground = null;
  }

  const token = registeredToken;
  registeredToken = null;

  // Start this first, while the session is still available.
  const removal = token
    ? api("/api/notifications/remove-token", {
        method: "DELETE",
        body: { fcm_token: token, device_type: "web" },
        silent401: true,
      }).catch(() => {})
    : null;

  // Also invalidate the token itself, so this browser stops receiving.
  if (messagingInstance) await deleteToken(messagingInstance).catch(() => {});
  await removal;
}
