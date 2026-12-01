
/* ======================================================
   USANEX — FIREBASE WEB PUSH SERVICE WORKER
   public/firebase-messaging-sw.js
====================================================== */

// Register click handler before Firebase imports.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl =
    event.notification?.data?.url || "/";

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    }).then(async (clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          await client.focus();

          if ("navigate" in client) {
            await client.navigate(targetUrl);
          }

          return;
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

importScripts(
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js"
);

firebase.initializeApp({
  apiKey: "AIzaSyByvYryRdb9ZtaaAWJ2jUh7oTvFP47ZFqc",
  projectId: "utanex-baabc",
  messagingSenderId: "751559854301",
  appId: "1:751559854301:web:91c51199b5c43d50f63334",
});

const messaging = firebase.messaging();

// ======================================================
// BACKGROUND NOTIFICATIONS
// ======================================================

messaging.onBackgroundMessage((payload) => {
  console.log("[web-push-sw] Background message received");

  const title =
    payload.notification?.title ||
    payload.data?.title ||
    "USANEX";

  const body =
    payload.notification?.body ||
    payload.data?.body ||
    "You have a new notification.";

  const options = {
    body,
    icon: "/utanexa-logo.png",
    badge: "/utanexa-logo.png",
    data: {
      ...(payload.data || {}),
      url: payload.data?.url || "/",
    },
    tag: payload.data?.notification_id || undefined,
  };

  return self.registration.showNotification(title, options);
});
