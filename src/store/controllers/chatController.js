// src/store/controllers/chatController.js

import { getChatSocket, getNotifySocket, disconnectAll } from "../../lib/socket/socketClient";

import {
  chatMessageReceived,
  chatMessageEdited,
  chatReactionUpdated,
  chatAckReceived,
  chatReceiptReceived,
  chatTypingUpdate,
  chatPresenceUpdate,
  chatHistoryLoaded,
  chatMessageFailed,
  setChatConnected,
  setNotifyConnected,
} from "../slices/chatSlice";

import {
  bumpConnectionActivity,
  incrementUnreadCount,
} from "../slices/connectionsSlice";

// =========================================================
// GLOBAL TOAST EMITTER
// =========================================================

let _showToastFn = null;

/**
 * Bind the NotificationContext's showToast so the controller can
 * surface in-app toasts for messages received while the user is
 * not viewing that chat screen.
 *
 * Call this ONCE from MainNavigation useEffect.
 */
export function bindNotificationEmitter(showToast) {
  _showToastFn = typeof showToast === "function" ? showToast : null;
}

function _emitGlobalNotification(payload) {
  if (typeof _showToastFn !== "function") return;
  try {
    _showToastFn({
      title: payload.senderName || "New Message",
      message: payload.message || "You have a new message",
      type: payload.type, // "chat" | "couple" | "message_reaction"
      profilePhoto: payload.profilePhoto || null,
      emoji: payload.emoji || null,
      onPress: payload._onPress,
    });
  } catch (e) {
    console.warn("[chatController] toast failed:", e);
  }
}

// =========================================================
// CONTROLLER
// =========================================================

class ChatController {
  constructor() {
    this.dispatch = null;
    this.currentUserId = null;
    this.navRef = null;
    this.focusedPeerId = null;
    this.historyRequestCounter = 0;
    this.latestHistoryRequestByPeer = new Map();
    this.bound = false;
  }

  /**
   * Start socket connections. Call once after login.
   */
start({ dispatch, userId, navigationRef } = {}) {
  const liveSocket = getChatSocket();

  console.log("[chatController] start() called", {
    userId,
    userIdType: typeof userId,
    alreadyBound: this.bound,
    socketConnected: liveSocket?.connected,
    hasDispatch: !!dispatch,
  });

  if (this.bound) {
    if (liveSocket && !liveSocket.connected) {
      console.warn("[chatController] bound but socket dead → reconnecting");
      this.dispatch = dispatch || this.dispatch;
      liveSocket.connect();
      getNotifySocket().connect();
    }
    return;
  }

  this.dispatch = dispatch;
  this.currentUserId = Number(userId);
  this.navRef = navigationRef || null;

  if (!this.dispatch || !Number.isFinite(this.currentUserId)) {
    console.warn("[chatController] BAIL: missing dispatch or invalid numeric userId", {
      hasDispatch: !!this.dispatch,
      currentUserId: this.currentUserId,
      rawUserId: userId,
    });
    return;
  }

  this.bound = true;
  this._bindChatSocket();
  this._bindNotifySocket();

  console.log("[chatController] calling socket.connect()");
  getChatSocket().connect();
  getNotifySocket().connect();
}

  stop() {
    this.bound = false;
    this.currentUserId = null;
    this.dispatch = null;
    this.focusedPeerId = null;
    disconnectAll();
  }

  setFocusedPeer(peerId) {
    this.focusedPeerId = peerId != null ? Number(peerId) : null;
  }

  // ---------------------------------------------------------
  // ACTIONS (screens call these)
  // ---------------------------------------------------------

  loadHistory(peerId, limit = 100, offset = 0) {
    if (!peerId) return;
    const s = getChatSocket();
    if (!s.connected) return;

    const numericPeerId = Number(peerId);
    const requestId = `history_${++this.historyRequestCounter}_${Date.now()}`;
    this.latestHistoryRequestByPeer.set(numericPeerId, requestId);

    s.emit("chat:history", {
      peerId: numericPeerId,
      requestId,
      limit: Number(limit),
      offset: Number(offset),
    });
  }

  sendMessage({
    peerId,
    content,
    mediaUrl,
    mediaType,
    replyToMessageId,
    clientMessageId,
  }) {
    if (!peerId) return { success: false, error: "no_peer" };

    const s = getChatSocket();
    if (!s.connected) return { success: false, error: "offline" };

    const cid = clientMessageId || this._cid();

    return new Promise((resolve) => {
      s.timeout(15000).emit(
        "chat:send",
        {
          receiverId: Number(peerId),
          content: content || "",
          mediaUrl: mediaUrl || null,
          mediaType: mediaType || null,
          replyToMessageId: replyToMessageId ?? null,
          clientMessageId: cid,
          messageType: "text",
        },
        (timeoutError, result) => {
          if (timeoutError) {
            resolve({ success: false, error: "Message save confirmation timed out. Check the chat before retrying." });
            return;
          }
          if (result?.status !== "sent" || !result?.message_id) {
            resolve({ success: false, error: result?.error || "Message could not be saved." });
            return;
          }
          resolve({
            success: true,
            clientMessageId: cid,
            messageId: result.message_id,
          });
        }
      );
    });
  }

  sendReaction({ peerId, messageId, emoji }) {
    if (!peerId || !messageId || !emoji) {
      return Promise.resolve({ success: false, error: "invalid_payload" });
    }
    const socket = getChatSocket();
    if (!socket.connected) {
      return Promise.resolve({ success: false, error: "offline" });
    }
    return new Promise((resolve) => {
      socket.timeout(10000).emit(
        "chat:reaction",
        { peerId: Number(peerId), messageId: Number(messageId), emoji: String(emoji) },
        (timeoutError, result) => {
          if (timeoutError || result?.status !== "saved") {
            resolve({ success: false, error: result?.error || "reaction_failed" });
            return;
          }
          resolve({ success: true, data: result });
        }
      );
    });
  }

  deleteReaction({ peerId, messageId }) {
    if (!peerId || !messageId) return Promise.resolve({ success: false, error: "invalid_payload" });
    const socket = getChatSocket();
    if (!socket.connected) return Promise.resolve({ success: false, error: "offline" });
    return new Promise((resolve) => {
      socket.timeout(10000).emit(
        "chat:reaction:delete",
        { peerId: Number(peerId), messageId: Number(messageId) },
        (timeoutError, result) => {
          if (timeoutError || result?.status !== "deleted") {
            resolve({ success: false, error: result?.error || "reaction_delete_failed" });
            return;
          }
          resolve({ success: true, data: result });
        }
      );
    });
  }

  loadReactionNotifications() {
    const socket = getChatSocket();
    if (!socket.connected) return Promise.resolve([]);
    return new Promise((resolve) => {
      socket.timeout(8000).emit("chat:reaction:notifications", (error, result) => {
        resolve(!error && result?.status === "ok" && Array.isArray(result.items) ? result.items : []);
      });
    });
  }

  markReactionNotificationRead(notificationId) {
    const socket = getChatSocket();
    if (socket.connected && notificationId) {
      socket.emit("chat:reaction:read", { notificationId: Number(notificationId) });
    }
  }

  editMessage({ peerId, messageId, content }) {
    if (!peerId || !messageId || !String(content || "").trim()) {
      return Promise.resolve({
        success: false,
        error: "invalid_payload",
      });
    }

    const s = getChatSocket();

    if (!s.connected) {
      return Promise.resolve({
        success: false,
        error: "offline",
      });
    }

    return new Promise((resolve) => {
      s.timeout(10000).emit(
        "chat:edit",
        {
          peerId: Number(peerId),
          messageId: Number(messageId),
          content: String(content).trim(),
        },
        (timeoutError, result) => {
          if (timeoutError) {
            resolve({
              success: false,
              error: "Edit request timed out",
            });
            return;
          }

          if (result?.status !== "edited" || !result?.message) {
            resolve({
              success: false,
              error: result?.error || "Message update failed",
            });
            return;
          }

          resolve({
            success: true,
            message: result.message,
          });
        }
      );
    });
  }

  setTyping(peerId, isTyping) {
    if (!peerId) return;
    const s = getChatSocket();
    if (!s.connected) return;
    s.emit("chat:typing", {
      peerId: Number(peerId),
      isTyping: !!isTyping,
    });
  }

  markRead(peerId, messageId) {
    if (!peerId || messageId == null) return;
    const s = getChatSocket();
    if (!s.connected) return;
    s.emit("chat:read", {
      peerId: Number(peerId),
      messageId,
    });
  }

  // ---------------------------------------------------------
  // INTERNALS
  // ---------------------------------------------------------

  _cid() {
    return `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  _bindChatSocket() {
    const s = getChatSocket();
    const d = this.dispatch;

    s.on("connect", () => {
      d(setChatConnected(true));
      if (this.focusedPeerId != null) {
        this.loadHistory(this.focusedPeerId, 100, 0);
      }
    });

    s.on("disconnect", () => {
      d(setChatConnected(false));
    });

    s.on("chat:message", ({ message }) => {
      const me = this.currentUserId;

      // Bucket key = the other user
      const peerId =
        Number(message.sender_id) === me
          ? Number(message.receiver_id)
          : Number(message.sender_id);

      d(chatMessageReceived(message));

      d(
        bumpConnectionActivity({
          userId: peerId,
          lastMessageAt: message.created_at,
        })
      );

      // Receiver got the message on this device = Delivered
      if (Number(message.receiver_id) === me && message.id != null) {
        s.emit("chat:delivered", {
          peerId,
          messageId: message.id,
        });

        // WhatsApp-style unread count: count only messages from other chats.
        if (this.focusedPeerId === peerId) {
          s.emit("chat:read", {
            peerId,
            messageId: message.id,
          });
        } else {
          d(incrementUnreadCount({ userId: peerId }));
        }
      }
    });

    s.on("chat:reaction:update", (payload) => {
      if (payload?.reaction && payload?.message_id != null) {
        d(chatReactionUpdated(payload));
      }
    });

    // Same-chat reaction popups are rendered at the bottom of ChatScreen
    // from chat:reaction:update, for both the reactor and message author.

    s.on("chat:message:edited", ({ message }) => {
      if (message) {
        d(chatMessageEdited(message));
      }
    });

    s.on("chat:ack", (ack) => {
      d(chatAckReceived(ack));
    });

    s.on("chat:receipt", (receipt) => {
      d(chatReceiptReceived(receipt));
    });

    s.on("chat:typing", (p) => {
      d(chatTypingUpdate(p));
    });

    s.on("chat:presence", (p) => {
      d(chatPresenceUpdate(p));
    });

    s.on("chat:history", ({ messages, peerId: responsePeerId, requestId }) => {
      if (this.focusedPeerId == null) return;

      const peerId = Number(this.focusedPeerId);
      const expectedRequestId = this.latestHistoryRequestByPeer.get(peerId);

      // New Node servers echo peerId/requestId. Older deployed servers do not;
      // accept their response only for the currently focused chat.
      if (responsePeerId != null && Number(responsePeerId) !== peerId) return;
      if (requestId && requestId !== expectedRequestId) return;
      if (!requestId && !expectedRequestId) return;

      const history = Array.isArray(messages) ? messages : [];

      d(
        chatHistoryLoaded({
          peerId,
          messages: history,
        })
      );

      // Mark previously received messages as Seen
      const incomingMessages = history.filter(
        (message) =>
          Number(message.receiver_id) === Number(this.currentUserId) &&
          message.id != null
      );

      if (incomingMessages.length > 0) {
        const latestIncoming = incomingMessages.reduce((latest, message) =>
          new Date(message.created_at || 0).getTime() >
          new Date(latest.created_at || 0).getTime()
            ? message
            : latest
        );

        s.emit("chat:read", {
          peerId,
          messageId: latestIncoming.id,
        });
      }
    });

    s.on("chat:error", (err) => {
      if (err?.client_message_id) {
        d(chatMessageFailed(err.client_message_id));
      }
      console.warn("[chat] server error:", err);
    });
  }

  _bindNotifySocket() {
    const s = getNotifySocket();
    const d = this.dispatch;

    s.on("connect", () => d(setNotifyConnected(true)));
    s.on("disconnect", () => d(setNotifyConnected(false)));

    s.on("notify:global", (payload) => {
      const isOnSameChat =
        payload.type === "chat" &&
        this.focusedPeerId != null &&
        payload.peer &&
        Number(payload.peer.id ?? payload.senderId) === this.focusedPeerId;

      if (isOnSameChat) return;

      _emitGlobalNotification({
        ...payload,
        _onPress: () => {
          try {
            const nav = this.navRef;
            if (!nav) return;
            if (payload.type === "couple") {
              nav.navigate("CoupleChat", { user: payload.peer });
            } else {
              nav.navigate("Chat", {
                user: payload.peer,
                user_id: String(payload.peer?.user_id ?? ""),
              });
            }
          } catch (e) {
            console.warn("[chatController] nav failed:", e);
          }
        },
      });
    });
  }
}

// =========================================================
// SINGLETON
// =========================================================

export const chatController = new ChatController();