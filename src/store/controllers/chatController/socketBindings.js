import { getChatSocket, getNotifySocket } from "../../../lib/socket/socketClient";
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
} from "../../slices/chatSlice";
import { bumpConnectionActivity, incrementUnreadCount } from "../../slices/connectionsSlice";
import { _emitGlobalNotification } from "./helpers";

// Mixed into ChatController.prototype, so `this` is the controller.
export const socketBindings = {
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
        Number(message.sender_id) === me ? Number(message.receiver_id) : Number(message.sender_id);

      d(chatMessageReceived(message));

      // Global notification for incoming messages
      if (
        Number(message.receiver_id) === Number(me) &&
        Number(message.sender_id) !== Number(me) &&
        this.focusedPeerId !== Number(message.sender_id)
      ) {
        const sender = this.getPeer(peerId);
        _emitGlobalNotification({
          type: "chat",
          senderName: sender?.name || sender?.username || "New Message",
          profilePhoto: sender?.profile_photo || sender?.photo || null,
          _onPress: sender
            ? () => this.navRef?.navigate("Chat", { user: sender, user_id: String(sender.user_id) })
            : undefined,
          message:
            message.content ||
            (message.media_type
              ? `Sent a ${message.media_type}`
              : "You received a new message"),
        });
      }
      d(
        bumpConnectionActivity({
          userId: peerId,
          lastMessageAt: message.created_at,
          unhide:
            Number(message.receiver_id) === Number(me) &&
            Number(message.sender_id) !== Number(me),
        }),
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
        }),
      );

      // Mark previously received messages as Seen
      const incomingMessages = history.filter(
        (message) =>
          Number(message.receiver_id) === Number(this.currentUserId) && message.id != null,
      );

      if (incomingMessages.length > 0) {
        const latestIncoming = incomingMessages.reduce((latest, message) =>
          new Date(message.created_at || 0).getTime() > new Date(latest.created_at || 0).getTime()
            ? message
            : latest,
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
  },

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
  },
};
