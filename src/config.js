// config.js
const FALLBACK_URL = "https://usanex-backendapps-vlty.onrender.com";

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || FALLBACK_URL;
export const WS_BASE_URL = API_BASE_URL.replace(/^http/, "ws");


// Node chat service — separate host/port
export const WS_URL =
  process.env.EXPO_PUBLIC_WS_URL ||
  "https://node-chat-service-65rs.onrender.com";

export const USE_NODE_CHAT =
  process.env.EXPO_PUBLIC_USE_NODE_CHAT !== "false";

  export const FEED_URL =
  process.env.EXPO_PUBLIC_FEED_URL || "";   // empty = use FastAPI