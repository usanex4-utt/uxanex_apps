
import { io } from "socket.io-client";
import { getSocketIOUrl, loadSession } from "../../api/client";
import type { ChatSocket } from "./types";

// =========================================================
// SOCKET INSTANCES
// =========================================================

let chatSocket: ChatSocket | null = null;
let notifySocket: ChatSocket | null = null;

// =========================================================
// SESSION
// =========================================================

interface SessionData {
  token?: string;
  session_token?: string;
}

export async function getSocketAuth(
  callback: (data: { token: string | null }) => void
): Promise<void> {
  try {
    const session: unknown = await loadSession();

    let token: string | null = null;

    if (typeof session === "string") {
      token = session;
    } else if (
      session !== null &&
      typeof session === "object"
    ) {
      const sessionData = session as SessionData;

      if (typeof sessionData.token === "string") {
        token = sessionData.token;
      } else if (
        typeof sessionData.session_token === "string"
      ) {
        token = sessionData.session_token;
      }
    }

    console.log(
      "[Socket Auth]",
      token ? "Session token available" : "Session token missing"
    );

    callback({ token });
  } catch (error) {
    console.warn(
      "[Socket Auth] Failed to load session:",
      error
    );

    callback({ token: null });
  }
}

// =========================================================
// COMMON SOCKET CONFIGURATION
// =========================================================

const socketOptions = {
  transports: ["websocket", "polling"] as (
    | "websocket"
    | "polling"
  )[],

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

  console.log("[Socket] Chat socket created:", url);

  chatSocket.on("connect", () => {
    console.log(
      "[Chat Socket] Connected:",
      chatSocket?.id
    );
  });

  chatSocket.on("disconnect", (reason) => {
    console.log(
      "[Chat Socket] Disconnected:",
      reason
    );
  });

  chatSocket.on("connect_error", (error) => {
    console.warn(
      "[Chat Socket] Connection error:",
      error.message
    );
  });

  chatSocket.io.on("reconnect_attempt", (attempt) => {
    console.log(
      "[Chat Socket] Reconnection attempt:",
      attempt
    );
  });

  chatSocket.io.on("reconnect", (attempt) => {
    console.log(
      "[Chat Socket] Reconnected after attempts:",
      attempt
    );
  });

  return chatSocket;
}

// =========================================================
// CALL SOCKET
// Uses the same /chat namespace.
// =========================================================

export function getCallSocket(): ChatSocket {
  return getChatSocket();
}

// =========================================================
// NOTIFICATION SOCKET
// =========================================================

export function getNotifySocket(): ChatSocket {
  if (notifySocket) {
    return notifySocket;
  }

  const url = `${getSocketIOUrl()}/notifications`;

  notifySocket = io(url, {
    ...socketOptions,
  }) as ChatSocket;

  console.log(
    "[Socket] Notification socket created:",
    url
  );

  notifySocket.on("connect", () => {
    console.log(
      "[Notification Socket] Connected:",
      notifySocket?.id
    );
  });

  notifySocket.on("disconnect", (reason) => {
    console.log(
      "[Notification Socket] Disconnected:",
      reason
    );
  });

  notifySocket.on("connect_error", (error) => {
    console.warn(
      "[Notification Socket] Connection error:",
      error.message
    );
  });

  return notifySocket;
}

// =========================================================
// CONNECT HELPERS
// =========================================================

export function connectChatSocket(): ChatSocket {
  const socket = getChatSocket();

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

export function connectCallSocket(): ChatSocket {
  // Calling and chat share the same socket connection.
  return connectChatSocket();
}

export function connectNotifySocket(): ChatSocket {
  const socket = getNotifySocket();

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

// =========================================================
// DISCONNECT HELPERS
// =========================================================

export function disconnectChatSocket(): void {
  if (chatSocket) {
    chatSocket.disconnect();
  }
}

export function disconnectNotifySocket(): void {
  if (notifySocket) {
    notifySocket.disconnect();
  }
}

// =========================================================
// DISCONNECT ALL — LOGOUT
// =========================================================

export function disconnectAll(): void {
  if (chatSocket) {
    chatSocket.removeAllListeners();
    chatSocket.disconnect();
    chatSocket = null;
  }

  if (notifySocket) {
    notifySocket.removeAllListeners();
    notifySocket.disconnect();
    notifySocket = null;
  }

  console.log("[Socket] All sockets disconnected");
}
