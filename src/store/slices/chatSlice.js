// src/store/slices/chatSlice.js
import { createSlice, createEntityAdapter } from "@reduxjs/toolkit";

const adapter = createEntityAdapter({
  selectId: (m) => (m.id != null ? String(m.id) : String(m.client_message_id)),
  sortComparer: (a, b) => {
    const ta = new Date(a.created_at || 0).getTime();
    const tb = new Date(b.created_at || 0).getTime();
    return ta - tb;
  },
});

const initialState = {
  ...adapter.getInitialState(),
  // per-peer metadata
  byPeer: {}, // { [peerId]: { order: [msgId], loading, loadedAt } }
  typing: {}, // { [peerId]: boolean }
  presence: {}, // { [peerId]: { online, lastSeen } }
  unread: {}, // { [peerId]: number }
  pending: {}, // { [clientMessageId]: { peerId, at } }
  chatConnected: false,
  notifyConnected: false,
};

const slice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    setChatConnected(state, action) {
      state.chatConnected = !!action.payload;
    },
    setNotifyConnected(state, action) {
      state.notifyConnected = !!action.payload;
    },

    chatUploadStarted(state, action) {
      const message = action.payload;
      const id = String(message.client_message_id);
      adapter.upsertOne(state, { ...message, id, pending: true, status: "uploading", uploadProgress: 0 });
      const peerId = String(message.receiver_id);
      state.byPeer[peerId] = state.byPeer[peerId] || { order: [], loading: false, loadedAt: 0 };
      if (!state.byPeer[peerId].order.includes(id)) state.byPeer[peerId].order.push(id);
    },

    chatUploadProgress(state, action) {
      const { client_message_id, progress } = action.payload || {};
      const message = Object.values(state.entities).find((item) => item.client_message_id === client_message_id);
      if (message) {
        message.uploadProgress = Math.max(0, Math.min(100, Number(progress) || 0));
        message.status = "uploading";
        message.pending = true;
        delete message.uploadError;
      }
    },

    chatUploadFailed(state, action) {
      const { client_message_id, error } = action.payload || {};
      const message = Object.values(state.entities).find((item) => item.client_message_id === client_message_id);
      if (message) {
        message.pending = false;
        message.status = "failed";
        message.uploadError = error || "Upload failed";
      }
    },

    chatMessageReceived(state, action) {
      const m = action.payload;
      const id = String(m.id ?? m.client_message_id);
      const isIncoming = Number(m.receiver_id) === Number(state._me);
      const peerId = String(isIncoming ? m.sender_id : m.receiver_id);

      // Replace optimistic message if client_message_id matches
      if (m.client_message_id) {
        const existing = Object.values(state.entities).find(
          (x) => x.client_message_id === m.client_message_id,
        );
        if (existing) {
          adapter.removeOne(state, existing.id ?? existing.client_message_id);
        }
      }

      adapter.upsertOne(state, { ...m, id, pending: false });

      state.byPeer[peerId] = state.byPeer[peerId] || {
        order: [],
        loading: false,
        loadedAt: 0,
      };
      if (!state.byPeer[peerId].order.includes(id)) {
        state.byPeer[peerId].order.push(id);
      }

      // Increment unread if we're not focused there (controller filters)
      if (isIncoming) {
        state.unread[peerId] = (state.unread[peerId] || 0) + 1;
      }
    },

    chatHistoryLoaded(state, action) {
      const { peerId, messages } = action.payload;
      const pid = String(peerId);
      state.byPeer[pid] = state.byPeer[pid] || {
        order: [],
        loading: false,
        loadedAt: 0,
      };
      state.byPeer[pid].loading = false;
      state.byPeer[pid].loadedAt = Date.now();

      const order = [];
      messages.forEach((m) => {
        const id = String(m.id ?? m.client_message_id);
        adapter.upsertOne(state, { ...m, id, pending: false });
        if (!order.includes(id)) order.push(id);
      });

      // Merge the server snapshot with messages already received live.
      // A history response can be older than a realtime chat:message event.
      // Never discard those newer local messages when history finishes later.
      state.byPeer[pid].order.forEach((id) => {
        const existing = state.entities[id];
        if (existing && !existing.is_deleted && !order.includes(String(id))) {
          order.push(String(id));
        }
      });

      order.sort((a, b) => {
        const ma = state.entities[a];
        const mb = state.entities[b];
        const ta = new Date(ma?.created_at || 0).getTime();
        const tb = new Date(mb?.created_at || 0).getTime();
        if (ta !== tb) return ta - tb;
        return String(ma?.id ?? a).localeCompare(String(mb?.id ?? b), undefined, { numeric: true });
      });

      state.byPeer[pid].order = order;
      state.unread[pid] = 0;
    },

    chatPinUpdated(state, action) {
      const { message_id, is_pinned } = action.payload || {};
      if (message_id == null) return;
      const message = state.entities[String(message_id)];
      if (message) message.is_pinned = !!is_pinned;
    },

    chatMessageDeleted(state, action) {
      const { peerId, message_id } = action.payload || {};
      if (message_id == null) return;
      const id = String(message_id);
      const pid = String(peerId ?? "");
      if (pid && state.byPeer[pid]) {
        state.byPeer[pid].order = state.byPeer[pid].order.filter(
          (messageId) => String(messageId) !== id,
        );
      }
      adapter.removeOne(state, id);
    },

    chatAckReceived(state, action) {
      const { client_message_id, message_id, created_at } = action.payload;
      if (!client_message_id) return;
      const optimistic = Object.values(state.entities).find(
        (x) => x.client_message_id === client_message_id,
      );
      if (!optimistic) return;

      adapter.removeOne(state, optimistic.id);
      adapter.upsertOne(state, {
        ...optimistic,
        id: String(message_id),
        pending: false,
        status: "sent",
        created_at: created_at || optimistic.created_at,
      });

      // Update order map
      Object.values(state.byPeer).forEach((bucket) => {
        const idx = bucket.order.indexOf(String(optimistic.id));
        if (idx >= 0) bucket.order[idx] = String(message_id);
      });

      delete state.pending[client_message_id];
    },

    chatReceiptReceived(state, action) {
      const { message_id, client_message_id, status } = action.payload;
      const id = String(message_id ?? "");
      const m =
        state.entities[id] ||
        (client_message_id &&
          Object.values(state.entities).find((x) => x.client_message_id === client_message_id));
      if (!m) return;

      if (status === "delivered") {
        m.is_delivered = 1;
        m.status = m.is_read ? "seen" : "delivered";
      } else if (status === "seen" || status === "read") {
        m.is_delivered = 1;
        m.is_read = 1;
        m.status = "seen";
      }
    },

    chatReactionUpdated(state, action) {
      const { message_id, reaction } = action.payload || {};
      if (message_id == null || !reaction) return;
      const message = state.entities[String(message_id)];
      if (!message) return;
      const reactions = Array.isArray(message.reactions) ? [...message.reactions] : [];
      const actorId = String(reaction.actor_id ?? reaction.actor?.id ?? "");
      const index = reactions.findIndex(
        (item) => String(item.actor_id ?? item.actor?.id) === actorId,
      );
      if (index >= 0) reactions[index] = reaction;
      else reactions.push(reaction);
      message.reactions = reactions;
    },

    chatReactionDeleted(state, action) {
      const { message_id, reaction_id, actor_id } = action.payload || {};
      if (message_id == null) return;
      const message = state.entities[String(message_id)];
      if (!message) return;
      message.reactions = (Array.isArray(message.reactions) ? message.reactions : []).filter(
        (item) => {
          if (reaction_id != null && String(item.id) === String(reaction_id)) return false;
          return !(
            actor_id != null && String(item.actor_id ?? item.actor?.id) === String(actor_id)
          );
        },
      );
    },

    chatMessageEdited(state, action) {
      const updated = action.payload;

      if (!updated?.id) return;

      const id = String(updated.id);
      const existing = state.entities[id];

      const peerId = String(
        Number(updated.sender_id) === Number(state._me) ? updated.receiver_id : updated.sender_id,
      );

      adapter.upsertOne(state, {
        ...(existing || {}),
        ...updated,
        id,
        created_at: existing?.created_at || updated.created_at,
        is_edited: 1,
        pending: false,
      });

      state.byPeer[peerId] = state.byPeer[peerId] || {
        order: [],
        loading: false,
        loadedAt: 0,
      };

      if (!state.byPeer[peerId].order.includes(id)) {
        state.byPeer[peerId].order.push(id);
      }
    },

    chatMessageFailed(state, action) {
      const cid = action.payload;
      const m = Object.values(state.entities).find((x) => x.client_message_id === cid);
      if (m) {
        m.pending = false;
        m.status = "failed";
      }
      delete state.pending[cid];
    },

    chatTypingUpdate(state, action) {
      const { userId, isTyping } = action.payload;
      state.typing[String(userId)] = !!isTyping;
    },

    chatPresenceUpdate(state, action) {
      const { userId, online, lastSeen } = action.payload;
      state.presence[String(userId)] = {
        online: !!online,
        lastSeen: lastSeen || null,
      };
    },

    setMyUserId(state, action) {
      state._me = Number(action.payload);
    },
  },
});

export const {
  setChatConnected,
  setNotifyConnected,
  chatMessageReceived,
  chatUploadStarted,
  chatUploadProgress,
  chatUploadFailed,
  chatMessageEdited,
  chatReactionUpdated,
  chatReactionDeleted,
  chatHistoryLoaded,
  chatMessageDeleted,
  chatPinUpdated,
  chatAckReceived,
  chatReceiptReceived,
  chatMessageFailed,
  chatTypingUpdate,
  chatPresenceUpdate,
  setMyUserId,
} = slice.actions;

export const chatAdapter = adapter;
export default slice.reducer;
