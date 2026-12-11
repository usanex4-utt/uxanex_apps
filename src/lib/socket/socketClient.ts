
// src/lib/socket/socketClient.ts

import { io } from "socket.io-client";
import { getSocketIOUrl, loadSession } from "../../api/client";
import type { ChatSocket } from "./types";

let chatSocket: ChatSocket | null = null;
let notifySocket: ChatSocket | null = null;

type SessionData = {
  token?: string | null;
};

/**
 * Get authentication token whenever Socket.IO connects or reconnects.
 */
async function getSocketAuth(
  callback: (data: { token: string | null }) => void
): Promise<void> {
  try {
    const session: unknown = await loadSession();

    let token: string | null = null;

    if (typeof session === "string") {
      token = session;
    } else if (
      session !== null &&
      typeof session === "object" &&
      "token" in session
    ) {
      const sessionData = session as SessionData;

      token =
        typeof sessionData.token === "string"
          ? sessionData.token
          : null;
    }

    callback({ token });
  } catch (error) {
    console.warn("[Socket] Failed to load session:", error);
    callback({ token: null });
  }
}

/**
 * Common Socket.IO configuration.
 */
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

/**
 * Returns singleton chat socket.
 */
export function getChatSocket(): ChatSocket {
  if (chatSocket) {
    return chatSocket;
  }

  chatSocket = io(`${getSocketIOUrl()}/chat`, {
    ...socketOptions,
  }) as ChatSocket;

  chatSocket.on("connect", () => {
    console.log("[Chat Socket] Connected:", chatSocket?.id);
  });

  chatSocket.on("disconnect", (reason) => {
    console.log("[Chat Socket] Disconnected:", reason);
  });

  chatSocket.on("connect_error", (error) => {
    console.warn("[Chat Socket] Connection error:", error.message);
  });

  return chatSocket;
}

/**
 * Returns singleton notification socket.
 */
export function getNotifySocket(): ChatSocket {
  if (notifySocket) {
    return notifySocket;
  }

  notifySocket = io(`${getSocketIOUrl()}/notifications`, {
    ...socketOptions,
  }) as ChatSocket;

  notifySocket.on("connect", () => {
    console.log(
      "[Notification Socket] Connected:",
      notifySocket?.id
    );
  });

  notifySocket.on("disconnect", (reason) => {
    console.log("[Notification Socket] Disconnected:", reason);
  });

  notifySocket.on("connect_error", (error) => {
    console.warn(
      "[Notification Socket] Connection error:",
      error.message
    );
  });

  return notifySocket;
}

/**
 * Disconnect and destroy both socket instances.
 */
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
