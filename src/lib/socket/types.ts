
import type { Socket } from "socket.io-client";

// =========================================================
// DB ROWS
// =========================================================

export interface ChatMessageRow {
  id: number | string;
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
  message_type: string;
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

  pending?: boolean;
  status?: "sending" | "sent" | "delivered" | "seen" | "failed";
  client_message_id?: string;
  _media_url_cached_at?: number;
}

// =========================================================
// SHARED PRIMITIVES
// =========================================================

export interface PeerUser {
  id?: number;
  db_id?: number;
  user_id: string;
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
// CHAT CLIENT -> SERVER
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
  partnerId: number;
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
// CALLING TYPES
// =========================================================

export type CallType = "audio" | "video";

export type CallStatus =
  | "ringing"
  | "accepted"
  | "rejected"
  | "ended";

// =========================================================
// CALL ACKNOWLEDGEMENTS
// =========================================================

export interface CallInitiatePayload {
  to: number;
  callType?: CallType;
}

export interface CallInitiateAck {
  status: "ringing";
  to: number;
  ringTimeout: number;
}

export interface CallInitiateError {
  error:
    | "invalid_peer"
    | "invalid_call_type"
    | "not_connected"
    | "user_busy"
    | "server_error";
}

export type CallInitiateAckResponse =
  | CallInitiateAck
  | CallInitiateError;

// =========================================================
// INCOMING CALL
// =========================================================

export interface IncomingCallPayload {
  from: number;
  fromName: string;
  fromPhoto: string | null;
  callType: CallType;
  ringTimeout: number;
}

// =========================================================
// ACCEPT CALL
// =========================================================

export interface CallAcceptPayload {
  to: number;
}

export interface CallAcceptAck {
  status: "accepted";
  heartbeatInterval: number;
}

export interface CallAcceptError {
  error:
    | "invalid_peer"
    | "not_connected"
    | "call_not_found_or_expired"
    | "server_error";
}

export type CallAcceptAckResponse =
  | CallAcceptAck
  | CallAcceptError;

// =========================================================
// REJECT / END / HEARTBEAT
// =========================================================

export interface CallPeerPayload {
  to: number;
}

// =========================================================
// CALL STATUS EVENTS
// =========================================================

export interface CallPeerEvent {
  from: number;
}

// =========================================================
// WEBRTC STRUCTURAL TYPES
// =========================================================

export interface WebRTCSessionDescription {
  type: "offer" | "answer" | "pranswer" | "rollback";
  sdp?: string;
}

export interface WebRTCIceCandidate {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

// =========================================================
// WEBRTC CLIENT -> SERVER
// =========================================================

export interface WebRTCOfferPayload {
  to: number;
  offer: WebRTCSessionDescription;
}

export interface WebRTCAnswerPayload {
  to: number;
  answer: WebRTCSessionDescription;
}

export interface WebRTCIceCandidatePayload {
  to: number;
  candidate: WebRTCIceCandidate;
}

// =========================================================
// WEBRTC SERVER -> CLIENT
// =========================================================

export interface IncomingWebRTCOffer {
  from: number;
  offer: WebRTCSessionDescription;
}

export interface IncomingWebRTCAnswer {
  from: number;
  answer: WebRTCSessionDescription;
}

export interface IncomingWebRTCIceCandidate {
  from: number;
  candidate: WebRTCIceCandidate;
}

// =========================================================
// SERVER -> CLIENT DATA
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

export interface GlobalNotificationPayload {
  type: "chat" | "couple" | "connection_request" | "moment";
  senderName: string;
  senderId?: number;
  message: string;
  peer?: PeerUser;
  messageId?: number | string;
}

// =========================================================
// SERVER -> CLIENT EVENTS
// =========================================================

export interface ServerToClientEvents {
  // Connection
  connected: (p: { userId: number }) => void;
  pong: () => void;

  // Chat
  "chat:message": (p: MessagePayload) => void;
  "chat:ack": (p: AckPayload) => void;
  "chat:receipt": (p: ReceiptPayload) => void;
  "chat:typing": (p: TypingPayload) => void;
  "chat:presence": (p: PresencePayload) => void;
  "chat:error": (p: ErrorPayload) => void;

  "chat:history": (p: {
    peerId: number;
    requestId?: string | null;
    messages: (ChatMessageRow | CoupleMessageRow)[];
  }) => void;

  // Calling
  "call:incoming": (p: IncomingCallPayload) => void;
  "call:accepted": (p: CallPeerEvent) => void;
  "call:rejected": (p: CallPeerEvent) => void;
  "call:ended": (p: CallPeerEvent) => void;

  // WebRTC signaling
  "webrtc:offer": (p: IncomingWebRTCOffer) => void;
  "webrtc:answer": (p: IncomingWebRTCAnswer) => void;
  "webrtc:ice-candidate": (
    p: IncomingWebRTCIceCandidate
  ) => void;

  // Notifications
  "notify:global": (p: GlobalNotificationPayload) => void;
}

// =========================================================
// CLIENT -> SERVER EVENTS
// =========================================================

export interface ClientToServerEvents {
  // Chat
  "chat:send": (
    p: ChatSendPayload,
    ack?: (r: AckPayload | { error: string }) => void
  ) => void;

  "chat:read": (p: ReadEmitPayload) => void;
  "chat:typing": (p: TypingEmitPayload) => void;

  "chat:history": (p: {
    peerId: number;
    requestId?: string;
    limit?: number;
    offset?: number;
  }) => void;

  // Calling
  "call:initiate": (
    p: CallInitiatePayload,
    ack?: (r: CallInitiateAckResponse) => void
  ) => void;

  "call:accept": (
    p: CallAcceptPayload,
    ack?: (r: CallAcceptAckResponse) => void
  ) => void;

  "call:reject": (p: CallPeerPayload) => void;
  "call:end": (p: CallPeerPayload) => void;
  "call:heartbeat": (p: CallPeerPayload) => void;

  // WebRTC signaling
  "webrtc:offer": (p: WebRTCOfferPayload) => void;
  "webrtc:answer": (p: WebRTCAnswerPayload) => void;
  "webrtc:ice-candidate": (
    p: WebRTCIceCandidatePayload
  ) => void;

  // Generic
  ping: () => void;
}

// =========================================================
// TYPED SOCKET
// =========================================================

export type ChatSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;
