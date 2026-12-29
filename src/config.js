// Env values win; the fallbacks keep the app from crashing when none are set.
const API_FALLBACK = "https://usanex-backendapps-vlty.onrender.com";
const WS_FALLBACK = "https://node-chat-service-65rs.onrender.com";

export const API_BASE_URL =
  (__DEV__ ? process.env.EXPO_PUBLIC_LOCAL_API_URL : process.env.EXPO_PUBLIC_LIVE_API_URL) ||
  process.env.EXPO_PUBLIC_API_URL ||
  API_FALLBACK;

export const WS_BASE_URL = API_BASE_URL.replace(/^http/, "ws");

export const WS_URL =
  (__DEV__ ? process.env.EXPO_PUBLIC_LOCAL_WS_URL : process.env.EXPO_PUBLIC_LIVE_WS_URL) ||
  process.env.EXPO_PUBLIC_WS_URL ||
  WS_FALLBACK;

export const USE_NODE_CHAT = process.env.EXPO_PUBLIC_USE_NODE_CHAT === "true";

export const FEED_URL = process.env.EXPO_PUBLIC_FEED_URL || ""; // empty = use FastAPI
