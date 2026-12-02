
/* ==========================================
   USANEX - FIREBASE SERVICE WORKER
========================================== */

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

// Background notification ko Firebase automatically display karega.
// Yahan showNotification() dobara call MAT karna.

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
