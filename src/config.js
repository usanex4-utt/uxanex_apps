const IS_DEVELOPMENT = __DEV__;

export const API_BASE_URL = IS_DEVELOPMENT
  ? process.env.EXPO_PUBLIC_LOCAL_API_URL
  : process.env.EXPO_PUBLIC_LIVE_API_URL;

export const WS_BASE_URL = API_BASE_URL.replace(/^http/, "ws");

export const WS_URL = IS_DEVELOPMENT
  ? process.env.EXPO_PUBLIC_LOCAL_WS_URL
  : process.env.EXPO_PUBLIC_LIVE_WS_URL;

export const USE_NODE_CHAT =
  process.env.EXPO_PUBLIC_USE_NODE_CHAT === "true";

export const FEED_URL =
  process.env.EXPO_PUBLIC_FEED_URL || "";