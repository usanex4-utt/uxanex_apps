import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { API_BASE_URL, WS_URL } from "../config";

const COOKIE_NAME = "usanex_session";
const isWeb = Platform.OS === "web";

const store = {
  get: async (key) => (isWeb ? window.localStorage.getItem(key) : SecureStore.getItemAsync(key)),

  set: async (key, value) =>
    isWeb ? window.localStorage.setItem(key, value) : SecureStore.setItemAsync(key, value),

  del: async (key) =>
    isWeb ? window.localStorage.removeItem(key) : SecureStore.deleteItemAsync(key),
};

let session = null;
let sessionLoaded = false;
let onUnauthorized = () => {};

export function setUnauthorizedHandler(fn) {
  onUnauthorized = typeof fn === "function" ? fn : () => {};
}

export async function loadSession() {
  try {
    session = await store.get(COOKIE_NAME);
  } catch (error) {
    session = null;
    console.error("[API] Session loading failed:", error);
  }

  sessionLoaded = true;
  return session;
}

export async function getSessionToken() {
  if (!sessionLoaded) await loadSession();
  return session;
}

export async function clearSession() {
  session = null;
  sessionLoaded = true;

  try {
    await store.del(COOKIE_NAME);
  } catch (error) {
    console.error("[API] Session clearing failed:", error);
  }
}

export const cookieHeader = () => (session ? `${COOKIE_NAME}=${session}` : null);

async function captureCookie(response) {
  if (isWeb) return;

  const raw = response.headers.get("set-cookie");
  if (!raw) return;

  const match = raw.match(new RegExp(`${COOKIE_NAME}=([^;]*)`));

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
    console.error("[API] Cookie storage failed:", error);
  }
}

export function absUrl(path) {
  if (!path) return null;

  if (/^(https?:|file:|content:|blob:|data:)/i.test(path)) return path;

  const base = String(API_BASE_URL || "").replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;

  return `${base}${cleanPath}`;
}

export function getSocketIOUrl() {
  const url = String(WS_URL || "").trim();

  if (!url) {
    throw new Error("[Socket.IO] WS_URL is missing in config.js");
  }

  return url.replace(/\/+$/, "");
}

function parseResponseText(raw) {
  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch {
    return { detail: raw };
  }
}

function errorText(data, status) {
  const detail = data?.detail ?? data?.message ?? data?.error;

  if (typeof detail === "string") return detail;

  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg || JSON.stringify(item)).join(", ");
  }

  if (detail && typeof detail === "object") {
    return JSON.stringify(detail);
  }

  return `Request failed (${status})`;
}

export async function api(
  path,
  { method = "GET", body, form, signal, silent401 = false, headers: extraHeaders = {} } = {},
) {
  if (!sessionLoaded) await loadSession();

  const url = absUrl(path);

  if (!url) throw new Error("Invalid API URL.");

  const headers = {
    Accept: "application/json",
    ...extraHeaders,
  };

  const cookie = cookieHeader();

  if (cookie && !isWeb) {
    headers.Cookie = cookie;
  }

  if (session) {
    headers.Authorization = `Bearer ${session}`;
  }

  const isMultipart = form !== undefined;

  if (
    body !== undefined &&
    body !== null &&
    !isMultipart &&
    !headers["Content-Type"] &&
    !headers["content-type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  // IMPORTANT:
  // Never manually set Content-Type for FormData.
  // fetch automatically adds the multipart boundary.

  let response;

  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: isWeb ? "include" : "omit",
      body: isMultipart
        ? form
        : body !== undefined && body !== null
          ? JSON.stringify(body)
          : undefined,
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;

    console.error("[API] Network error:", {
      url,
      method,
      message: error?.message,
    });

    throw new Error(`Cannot reach server (${API_BASE_URL}). Check API URL and connection.`);
  }

  await captureCookie(response);

  const raw = await response.text();
  const data = parseResponseText(raw);

  if (response.ok && typeof data?.session_token === "string" && data.session_token) {
    session = data.session_token;
    sessionLoaded = true;

    try {
      await store.set(COOKIE_NAME, session);
    } catch (error) {
      console.error("[API] Session save failed:", error);
    }
  }

  if (response.status === 401 && !silent401) {
    try {
      onUnauthorized();
    } catch (error) {
      console.error("[API] Unauthorized handler failed:", error);
    }
  }

  if (!response.ok) {
    console.error("[API] Request failed:", {
      url,
      method,
      status: response.status,
      response: data,
    });

    const error = new Error(errorText(data, response.status));
    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
}

export function uploadMultipartWithProgress(path, form, onProgress) {
  return new Promise(async (resolve, reject) => {
    try {
      if (!sessionLoaded) await loadSession();
      const url = absUrl(path);
      if (!url) throw new Error("Invalid API URL.");
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.withCredentials = isWeb;
      xhr.setRequestHeader("Accept", "application/json");
      const cookie = cookieHeader();
      if (cookie && !isWeb) xhr.setRequestHeader("Cookie", cookie);
      if (session) xhr.setRequestHeader("Authorization", `Bearer ${session}`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && typeof onProgress === "function") {
          onProgress(Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100))));
        }
      };
      xhr.onload = () => {
        const data = parseResponseText(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve(data);
        } else {
          const error = new Error(errorText(data, xhr.status));
          error.status = xhr.status;
          error.data = data;
          reject(error);
        }
      };
      xhr.onerror = () => reject(new Error("Upload network error. Please retry."));
      xhr.onabort = () => reject(new Error("Upload cancelled."));
      xhr.send(form);
    } catch (error) {
      reject(error);
    }
  });
}
