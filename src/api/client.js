
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { API_BASE_URL, WS_BASE_URL } from "../config";

// ========================================================
// CONFIG
// ========================================================

const COOKIE_NAME = "usanex_session";
const isWeb = Platform.OS === "web";

// ========================================================
// ENDPOINTS
// ========================================================

export const EP = {
  coupleWs: (partnerUserId) =>
    `/ws/couple/${encodeURIComponent(partnerUserId)}`,
};

// ========================================================
// SESSION STORAGE
// ========================================================

const store = {
  get: async (key) =>
    isWeb
      ? window.localStorage.getItem(key)
      : SecureStore.getItemAsync(key),

  set: async (key, value) =>
    isWeb
      ? window.localStorage.setItem(key, value)
      : SecureStore.setItemAsync(key, value),

  del: async (key) =>
    isWeb
      ? window.localStorage.removeItem(key)
      : SecureStore.deleteItemAsync(key),
};

let session = null;
let sessionLoaded = false;
let onUnauthorized = () => {};

// ========================================================
// UNAUTHORIZED HANDLER
// ========================================================

export const setUnauthorizedHandler = (fn) => {
  onUnauthorized =
    typeof fn === "function" ? fn : () => {};
};

// ========================================================
// SESSION
// ========================================================

export async function loadSession() {
  try {
    session = await store.get(COOKIE_NAME);
    sessionLoaded = true;
  } catch (error) {
    session = null;
    sessionLoaded = true;

    console.error(
      "[API] Session loading failed:",
      error
    );
  }

  return session;
}

export async function clearSession() {
  session = null;
  sessionLoaded = true;

  try {
    await store.del(COOKIE_NAME);
  } catch (error) {
    console.error(
      "[API] Session clearing failed:",
      error
    );
  }
}

export const cookieHeader = () =>
  session ? `${COOKIE_NAME}=${session}` : null;

// ========================================================
// COOKIE CAPTURE
// ========================================================

async function captureCookie(response) {
  if (isWeb) return;

  const raw = response.headers.get("set-cookie");

  if (!raw) return;

  const match = raw.match(
    new RegExp(`${COOKIE_NAME}=([^;]*)`)
  );

  if (!match) return;

  const value = match[1].replace(/^"|"$/g, "");

  if (!value || /max-age=0(?!\d)/i.test(raw)) {
    await clearSession();
    return;
  }

  session = value;
  sessionLoaded = true;

  try {
    await store.set(COOKIE_NAME, value);
  } catch (error) {
    console.error(
      "[API] Cookie storage failed:",
      error
    );
  }
}

// ========================================================
// URL
// ========================================================

export function absUrl(path) {
  if (!path) return null;

  return /^https?:\/\//i.test(path)
    ? path
    : API_BASE_URL +
        (path.startsWith("/") ? path : `/${path}`);
}

// ========================================================
// ERROR HANDLING
// ========================================================

function errorText(data, status) {
  const detail = data?.detail ?? data?.message;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => item.msg || JSON.stringify(item))
      .join(", ");
  }

  return `Request failed (${status})`;
}

// ========================================================
// API REQUEST
// Supports:
// GET, POST, PUT, PATCH, DELETE
// JSON, FormData
// Custom Headers
// Authorization
// AbortController
// 401 Handling
// ========================================================

export async function api(
  path,
  {
    method = "GET",
    body,
    form,
    signal,
    silent401 = false,
    headers: extraHeaders = {},
  } = {}
) {
  // Load session before request.
  if (!sessionLoaded) {
    await loadSession();
  }

  // Custom headers support.
  const headers = {
    Accept: "application/json",
    ...extraHeaders,
  };

  // Cookie authentication.
  const cookie = cookieHeader();

  if (cookie && !isWeb) {
    headers.Cookie = cookie;
  }

  // Bearer authentication.
  if (session) {
    headers.Authorization = `Bearer ${session}`;
  }

  // JSON Content-Type.
  // Do not set Content-Type for FormData.
  if (
    body !== undefined &&
    body !== null &&
    form === undefined &&
    !headers["Content-Type"] &&
    !headers["content-type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  let response;

  try {
    response = await fetch(absUrl(path), {
      method,
      headers,

      credentials: isWeb ? "include" : "omit",

      body:
        form !== undefined
          ? form
          : body !== undefined && body !== null
          ? JSON.stringify(body)
          : undefined,

      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw error;
    }

    throw new Error(
      `Cannot reach server (${API_BASE_URL}). Check your connection / API URL.`
    );
  }

  // Capture cookie on native.
  await captureCookie(response);

  // Parse response.
  let data = {};

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  // Save session token.
  if (
    response.ok &&
    typeof data?.session_token === "string" &&
    data.session_token
  ) {
    session = data.session_token;
    sessionLoaded = true;

    try {
      await store.set(COOKIE_NAME, session);
    } catch (error) {
      console.error(
        "[API] Session save failed:",
        error
      );
    }
  }

  // Unauthorized handling.
  if (response.status === 401 && !silent401) {
    onUnauthorized();
  }

  // Handle API errors.
  if (!response.ok) {
    const error = new Error(
      errorText(data, response.status)
    );

    error.status = response.status;

    throw error;
  }

  return data;
}

// ========================================================
// WEBSOCKET
// ========================================================

export function openSocket(path) {
  if (!path) {
    throw new Error(
      "[WebSocket] Path is required."
    );
  }

  if (!sessionLoaded || !session) {
    throw new Error(
      "[WebSocket] Session is not loaded. Load session before connecting."
    );
  }

  const cleanPath = path.startsWith("/")
    ? path
    : `/${path}`;

  // Remove trailing slash from WS_BASE_URL.
  const base = WS_BASE_URL.replace(/\/+$/, "");

  let url = `${base}${cleanPath}`;

  // Backend accepts authentication through query parameter.
  const separator = url.includes("?") ? "&" : "?";

  url += `${separator}token=${encodeURIComponent(session)}`;

  // Never print token or complete URL.
  console.log(
    "[WebSocket] Connecting to:",
    cleanPath
  );

  return new WebSocket(url);
}
