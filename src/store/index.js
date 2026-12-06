// src/store/index.js
import { configureStore } from "@reduxjs/toolkit";
import auth from "./slices/authSlice";
import connections from "./slices/connectionsSlice";
import notifications from "./slices/notificationsSlice";
import reels from "./slices/reelsSlice";
import moments from "./slices/momentsSlice";
import chat from "./slices/chatSlice";

export const store = configureStore({
  reducer: {
    auth,
    connections,
    notifications,
    reels,
    moments,
     chat,
  },
});

console.log("[store] Store initialized successfully.");