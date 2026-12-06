// src/lib/socket/types.ts

// =========================================================
// DB rows (match backend/database/models.py)
// =========================================================

export interface ChatMessageRow {
  id: number | string;              // optimistic = tmp<ts>, server = int
  sender_id: number;
  receiver_id: number;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  reply_to_message_id: number | null;
  is_read: 0 | 1 | boolean;
  is_delivered: 0 | 1 | boolean;
  is_deleted: 0 | 1 | boolean;
  created_at: string;
  updated_at?: string;

  // client-only
  pending?: boolean;
  status?: "sending" | "sent" | "delivered" | "seen" | "failed";
  client_message_id?: string;
  _media_url_cached_at?: number;
}

export interface CoupleMessageRow {
  id: number | string;
  room_id: number;
  sender_id: number;
  receiver_id: number;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  message_type: string;             // "text" | "image" | "video" | "audio" | "document"
  reply_to_message_id: number | null;
  is_deleted: boolean;
  is_edited: boolean;
  ai_mode: string | null;
  ai_emotion: string | null;
  ai_intent: string | null;
  ai_intensity: number | null;
  ai_theme: string | null;
  created_at: string;
  updated_at: string;

  // client-only
  pending?: boolean;
  status?: "sending" | "sent" | "delivered" | "seen" | "failed";
  client_message_id?: string;
  _media_url_cached_at?: number;
}

// =========================================================
// Shared primitives
// =========================================================

export interface PeerUser {
  id?: number;                       // DB int (canonical for sender_id match)
  db_id?: number;
  user_id: string;                   // public string id
  username?: string;
  name?: string;
  profile_photo?: string | null;
}

export interface PresencePayload {
  userId: number;
  online: boolean;
  lastSeen?: string | null;
}

export interface TypingPayload {
  userId: number;
  isTyping: boolean;
}

export interface ReadReceiptPayload {
  messageId: number | string;
  clientMessageId?: string;
  status: "delivered" | "seen" | "read";
}

// =========================================================
// Client -> Server (emit)
// =========================================================

export interface ChatSendPayload {
  receiverId: number;
  content: string;
  clientMessageId: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  replyToMessageId?: number | null;
  messageType?: "text" | "image" | "video" | "audio" | "document";
}

export interface CoupleSendPayload {
  partnerId: number;                 // public or DB? Node ko DB int chahiye
  content: string;
  clientMessageId: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  replyToMessageId?: number | null;
}

export interface TypingEmitPayload {
  peerId: number;
  isTyping: boolean;
}

export interface ReadEmitPayload {
  peerId: number;
  messageId: number | string;
}

// =========================================================
// Server -> Client (on)
// =========================================================

export interface AckPayload {
  client_message_id: string;
  message_id: number | string;
  created_at?: string;
  status?: "sent" | "delivered" | "seen";
}

export interface MessagePayload {
  message: ChatMessageRow | CoupleMessageRow;
}

export interface ReceiptPayload {
  message_id: number | string;
  client_message_id?: string;
  status: "delivered" | "seen" | "read";
}

export interface ErrorPayload {
  client_message_id?: string;
  code: number;
  message: string;
}

// Global notification (replaces useGlobalNotificationSocket's shape)
export interface GlobalNotificationPayload {
  type: "chat" | "couple" | "connection_request" | "moment";
  senderName: string;
  senderId?: number;
  message: string;
  peer?: PeerUser;
  messageId?: number | string;
}

// =========================================================
// Typed socket.io interfaces
// =========================================================

import type { Socket } from "socket.io-client";

export interface ServerToClientEvents {
  // chat namespace
  "chat:message": (p: MessagePayload) => void;
  "chat:ack": (p: AckPayload) => void;
  "chat:receipt": (p: ReceiptPayload) => void;
  "chat:typing": (p: TypingPayload) => void;
  "chat:presence": (p: PresencePayload) => void;
  "chat:error": (p: ErrorPayload) => void;
  "chat:history": (p: { messages: (ChatMessageRow | CoupleMessageRow)[] }) => void;

  // notifications namespace
  "notify:global": (p: GlobalNotificationPayload) => void;

  // generic
  connected: (p: { userId: number }) => void;
  pong: () => void;
}

export interface ClientToServerEvents {
  "chat:send": (p: ChatSendPayload, ack?: (r: AckPayload) => void) => void;
  "chat:read": (p: ReadEmitPayload) => void;
  "chat:typing": (p: TypingEmitPayload) => void;
  "chat:history": (p: { peerId: number; limit?: number; offset?: number }) => void;
  ping: () => void;
}

export type ChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;