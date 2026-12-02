
/* ==========================================
   USANEX - FIREBASE SERVICE WORKER
========================================== */

// Firebase SDK
importScripts(
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js"
);

// Firebase initialization
firebase.initializeApp({
  apiKey: "AIzaSyByvYryRdb9ZtaaAWJ2jUh7oTvFP47ZFqc",
  projectId: "utanex-baabc",
  messagingSenderId: "751559854301",
  appId: "1:751559854301:web:91c51199b5c43d50f63334",
});

const messaging = firebase.messaging();

// USANEX LOGO
const NOTIFICATION_ICON = "/utanexa-logo.png";

// ==========================================
// BACKGROUND NOTIFICATION
// ==========================================

messaging.onBackgroundMessage((payload) => {
  console.log("[USANEX] Background message:", payload);

  const title =
    payload.data?.title ||
    payload.notification?.title ||
    "USANEX";

  const body =
    payload.data?.body ||
    payload.notification?.body ||
    "You have a new message.";

  const notificationId =
    payload.data?.notification_id || "usanex-message";

  const notificationOptions = {
    body: body,

    icon: NOTIFICATION_ICON,
    badge: NOTIFICATION_ICON,

    tag: notificationId,
    renotify: false,

    data: {
      url: payload.data?.url || "/",
      notification_id: notificationId,
    },
  };

  return self.registration.showNotification(
    title,
    notificationOptions
  );
});

// ==========================================
// NOTIFICATION CLICK
// ==========================================

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl =
    event.notification.data?.url || "/";

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }

      return clients.openWindow(targetUrl);
    })
  );
});
