import { io } from "socket.io-client";
import { getSocketIOUrl, loadSession } from "../../api/client";
import type { ChatSocket } from "./types";

// =========================================================
// SOCKET INSTANCE
// =========================================================

let chatSocket: ChatSocket | null = null;

// =========================================================
// SESSION
// =========================================================

interface SessionData {
  token?: string;
  session_token?: string;
}

async function getSocketAuth(callback: (data: { token: string | null }) => void): Promise<void> {
  try {
    const session: unknown = await loadSession();

    let token: string | null = null;

    if (typeof session === "string") {
      token = session;
    } else if (session !== null && typeof session === "object") {
      const sessionData = session as SessionData;

      if (typeof sessionData.token === "string") {
        token = sessionData.token;
      } else if (typeof sessionData.session_token === "string") {
        token = sessionData.session_token;
      }
    }

    callback({ token });
  } catch (error) {
    console.warn("[Socket Auth] Failed to load session:", error);

    callback({ token: null });
  }
}

// =========================================================
// COMMON SOCKET CONFIGURATION
// =========================================================

const socketOptions = {
  transports: ["websocket", "polling"] as ("websocket" | "polling")[],

  autoConnect: false,

  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 15000,

  timeout: 20000,

  auth: getSocketAuth,
};

// =========================================================
// CHAT SOCKET
// =========================================================

export function getChatSocket(): ChatSocket {
  if (chatSocket) {
    return chatSocket;
  }

  const url = `${getSocketIOUrl()}/chat`;

  chatSocket = io(url, {
    ...socketOptions,
  }) as ChatSocket;

  chatSocket.on("connect", () => {});

  chatSocket.on("disconnect", (reason) => {});

  chatSocket.on("connect_error", (error) => {
    console.warn("[Chat Socket] Connection error:", error.message);
  });

  chatSocket.io.on("reconnect_attempt", (attempt) => {});

  chatSocket.io.on("reconnect", (attempt) => {});

  return chatSocket;
}

// =========================================================
// CALL SOCKET
// Uses the same /chat namespace.
// =========================================================

// =========================================================
// NOTIFICATION SOCKET
// Uses the same authenticated /chat namespace.
// =========================================================

export function getNotifySocket(): ChatSocket {
  return getChatSocket();
}

// =========================================================
// CONNECT HELPERS
// =========================================================

// =========================================================
// DISCONNECT HELPERS
// =========================================================

// =========================================================
// DISCONNECT ALL — LOGOUT
// =========================================================

export function disconnectAll(): void {
  if (chatSocket) {
    chatSocket.removeAllListeners();
    chatSocket.disconnect();
    chatSocket = null;
  }
}
