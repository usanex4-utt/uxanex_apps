
// src/api/feedClient.js

import { FEED_URL, API_BASE_URL } from "../config";

// =========================================================
// CONFIGURATION
// =========================================================

const FEED_BASE_URL = (FEED_URL || "").replace(/\/+$/, "");
const API_BASE = (API_BASE_URL || "").replace(/\/+$/, "");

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
  if (!isConfigured) {
    return null;
  }

  try {
    const response = await fetch(buildUrl(FEED_BASE_URL, path), {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });

    // Cache miss or service error:
    // Fallback to FastAPI.
    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    // Invalid or empty response.
    if (data == null) {
      return null;
    }

    return data;

  } catch (error) {
    // C++ service unavailable.
    // FastAPI fallback will handle the request.
    console.warn(
      "[FeedClient] Feed service unavailable:",
      error?.message || error
    );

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

  const url = buildUrl(API_BASE, path);

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    credentials: "include",
  });

  if (!response.ok) {
    let errorMessage = "";

    try {
      const errorData = await response.json();
      errorMessage =
        errorData?.detail ||
        errorData?.message ||
        "";
    } catch {
      // Response was not JSON.
    }

    throw new Error(
      `[FeedClient] FastAPI request failed (${response.status}): ${
        errorMessage || path
      }`
    );
  }

  try {
    return await response.json();
  } catch {
    throw new Error(
      `[FeedClient] Invalid JSON response from FastAPI: ${path}`
    );
  }
}

// =========================================================
// FEED API
// =========================================================

export const feedApi = {

  // -------------------------------------------------------
  // HOME FEED
  // -------------------------------------------------------

  home: async (uid, cursor = 0) => {
    const userId = encode(uid);

    const cached = await tryFeed(
      `/feed/home/${userId}?cursor=${encode(cursor)}`
    );

    if (cached !== null) {
      return cached;
    }

    return fastapi(
      `/api/reels/feed?cursor=${encode(cursor)}`
    );
  },

  // -------------------------------------------------------
  // PROFILE FEED
  // -------------------------------------------------------

  profile: async (uid, { isMe = false } = {}) => {
    const userId = encode(uid);

    const cached = await tryFeed(
      `/feed/profile/${userId}`
    );

    if (cached !== null) {
      return cached;
    }

    // Own profile.
    if (isMe) {
      return fastapi("/api/reels/me/list");
    }

    // Other user's profile.
    return fastapi(
      `/api/reels/user/${userId}`
    );
  },

  // -------------------------------------------------------
  // SEARCH FEED
  // -------------------------------------------------------

  search: async (uid, q) => {
    const userId = encode(uid);
    const query = encode(q);

    const cached = await tryFeed(
      `/feed/search/${userId}?q=${query}`
    );

    if (cached !== null) {
      return cached;
    }

    return fastapi(
      `/api/reels/search?q=${query}`
    );
  },

  // -------------------------------------------------------
  // REPOSTS
  // -------------------------------------------------------

  reposts: async (uid) => {
    const userId = encode(uid);

    const cached = await tryFeed(
      `/feed/reposts/${userId}`
    );

    if (cached !== null) {
      return cached;
    }

    return fastapi(
      `/api/reels/reposts/${userId}`
    );
  },

};


// src/api/feedClient.js — existing ke saath

export const momentsApi = {

  storyRow: async (uid) =>
    (await tryFeed(`/feed/moments_storyrow/${encodeURIComponent(uid)}`)) ??
    fastapi(`/api/moments/story-row`),

  feed: async (uid) =>
    (await tryFeed(`/feed/moments_feed/${encodeURIComponent(uid)}`)) ??
    fastapi(`/api/moments/feed`),

  mine: async (uid) =>
    (await tryFeed(`/feed/moments_mine/${encodeURIComponent(uid)}`)) ??
    fastapi(`/api/moments/mine`),

  archive: async (uid) =>
    (await tryFeed(`/feed/moments_archive/${encodeURIComponent(uid)}`)) ??
    fastapi(`/api/moments/archive`),
};
// =========================================================
// DEFAULT EXPORT
// =========================================================

export default feedApi;
