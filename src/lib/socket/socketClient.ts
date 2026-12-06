// src/lib/socket/socketClient.ts
import { io, Socket } from "socket.io-client";
import { getSocketIOUrl } from "../../api/client";
import { loadSession } from "../../api/client";
import type { ChatSocket } from "./types";

let chatSocket: ChatSocket | null = null;
let notifySocket: ChatSocket | null = null;

/**
 * Returns the singleton chat socket. Auth token is pulled from storage
 * on every (re)connect via `loadSession()`.
 */
export function getChatSocket(): ChatSocket {
  if (chatSocket) return chatSocket;

  chatSocket = io(`${getSocketIOUrl()}/chat`, {
    transports: ["websocket"],      // RN me polling avoid karo
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
    timeout: 20000,
    auth: async (cb: (data: any) => void) => {
      // socket.io supports async auth callback
      const token = await loadSession().catch(() => null);
cb({ token: typeof token === "string" ? token : token?.token || null });
    },
  }) as ChatSocket;

  return chatSocket;
}

export function getNotifySocket(): ChatSocket {
  if (notifySocket) return notifySocket;

  notifySocket = io(`${getSocketIOUrl()}/notifications`, {
    transports: ["websocket"],
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
    timeout: 20000,
    auth: async (cb: (data: any) => void) => {
      const token = await loadSession().catch(() => null);
cb({ token: typeof token === "string" ? token : token?.token || null });
    },
  }) as ChatSocket;

  return notifySocket;
}

export function disconnectAll() {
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
}
