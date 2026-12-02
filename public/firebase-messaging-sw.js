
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
