// src/store/controllers/chatController.js

import { getChatSocket, disconnectAll } from "../../lib/socket/socketClient";

import { socketBindings } from "./chatController/socketBindings";
export { bindNotificationEmitter } from "./chatController/helpers";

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

  /** Connection entry for a numeric user id, if the list has been loaded. */
  getPeer(peerId) {
    const entities = this.getState?.()?.connections?.entities || {};
    return Object.values(entities).find((c) => Number(c?.id) === Number(peerId)) || null;
  }

  /**
   * Start socket connections. Call once after login.
   */
  start({ dispatch, getState, userId, navigationRef } = {}) {
    this.getState = getState || this.getState;
    const liveSocket = getChatSocket();

    if (this.bound) {
      if (liveSocket && !liveSocket.connected) {
        console.warn("[chatController] bound but socket dead -> reconnecting");
        this.dispatch = dispatch || this.dispatch;
        liveSocket.connect();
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

    getChatSocket().connect();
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

  sendMessage({ peerId, content, mediaUrl, mediaType, replyToMessageId, clientMessageId }) {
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
            resolve({
              success: false,
              error: "Message save confirmation timed out. Check the chat before retrying.",
            });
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
        },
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
      socket
        .timeout(10000)
        .emit(
          "chat:reaction",
          { peerId: Number(peerId), messageId: Number(messageId), emoji: String(emoji) },
          (timeoutError, result) => {
            if (timeoutError || result?.status !== "saved") {
              resolve({ success: false, error: result?.error || "reaction_failed" });
              return;
            }
            resolve({ success: true, data: result });
          },
        );
    });
  }

  deleteReaction({ peerId, messageId }) {
    if (!peerId || !messageId) return Promise.resolve({ success: false, error: "invalid_payload" });
    const socket = getChatSocket();
    if (!socket.connected) return Promise.resolve({ success: false, error: "offline" });
    return new Promise((resolve) => {
      socket
        .timeout(10000)
        .emit(
          "chat:reaction:delete",
          { peerId: Number(peerId), messageId: Number(messageId) },
          (timeoutError, result) => {
            if (timeoutError || result?.status !== "deleted") {
              resolve({ success: false, error: result?.error || "reaction_delete_failed" });
              return;
            }
            resolve({ success: true, data: result });
          },
        );
    });
  }

  loadReactionNotifications() {
    const socket = getChatSocket();
    if (!socket.connected) return Promise.resolve([]);
    return new Promise((resolve) => {
      socket.timeout(8000).emit("chat:reaction:notifications", (error, result) => {
        resolve(
          !error && result?.status === "ok" && Array.isArray(result.items) ? result.items : [],
        );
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
        },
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
}

Object.assign(ChatController.prototype, socketBindings);

// =========================================================
// SINGLETON
// =========================================================

export const chatController = new ChatController();
