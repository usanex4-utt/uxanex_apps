// src/api/feedClient.js

import { FEED_URL, API_BASE_URL } from "../config";
import { api } from "./client";

// =========================================================
// CONFIGURATION
// =========================================================

const FEED_BASE_URL = (FEED_URL || "").replace(/\\/+$/, "");
const API_BASE = (API_BASE_URL || "").replace(/\\/+$/, "");

const isConfigured = Boolean(FEED_BASE_URL);

// =========================================================
// HELPERS
// =========================================================

function encode(value) {
  return encodeURIComponent(String(value ?? ""));
}

function buildUrl(base, path) {
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

// =========================================================
// C++ FEED SERVICE
// =========================================================

async function tryFeed(path) {
  if (!isConfigured) return null;

  try {
    const response = await fetch(buildUrl(FEED_BASE_URL, path), {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) return null;

    const data = await response.json();
    return data == null ? null : data;
  } catch (error) {
    console.warn("[FeedClient] Feed service unavailable:", error?.message || error);
    return null;
  }
}

// =========================================================
// FASTAPI FALLBACK
// =========================================================

async function fastapi(path) {
  if (!API_BASE) {
    throw new Error("[FeedClient] API_BASE_URL is not configured");
  }

  try {
    return await api(path, { method: "GET" });
  } catch (error) {
    throw new Error(`[FeedClient] FastAPI request failed: ${error?.message || path}`);
  }
}

// =========================================================
// FEED API
// =========================================================

export const feedApi = {
  home: async (uid, cursor = 0) => {
    const userId = encode(uid);
    const cached = await tryFeed(`/feed/home/${userId}?cursor=${encode(cursor)}`);
    if (cached !== null) return cached;
    return fastapi(`/api/reels/user/${userId}/list`);
  },

  // Profile tabs use the authoritative FastAPI endpoints directly.
  // This avoids stale or incomplete C++ profile-cache responses.
  profile: async (uid, { isMe = false } = {}) => {
    const userId = encode(uid);
    return isMe
      ? fastapi("/api/reels/me/list")
      : fastapi(`/api/reels/user/${userId}/list`);
  },

  search: async (uid, q) => {
    const userId = encode(uid);
    const query = String(q || "").trim();

    if (!query) {
      return { reels: [], count: 0, cached: false };
    }

    const encodedQuery = encode(query);
    const cached = await tryFeed(`/feed/search/${userId}?q=${encodedQuery}`);
    if (cached !== null) return cached;
    return fastapi(`/api/reels/search?q=${encodedQuery}`);
  },

  // Reposts also come directly from FastAPI for consistent profile privacy.
  reposts: async (uid) => {
    const userId = encode(uid);
    return fastapi(`/api/reels/user/${userId}/reposts`);
  },
};

export default feedApi;
