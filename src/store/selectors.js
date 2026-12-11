
import { createSelector } from "@reduxjs/toolkit";

import { connectionsAdapter } from "./slices/connectionsSlice";
import { reelsAdapter } from "./slices/reelsSlice";
import { notificationsActivityAdapter } from "./slices/notificationsSlice";
import { chatAdapter } from "./slices/chatSlice";

// ═══════════════════════════════════════════════
// SAFETY CHECKS
// ═══════════════════════════════════════════════

if (
  __DEV__ &&
  (!reelsAdapter || typeof reelsAdapter.getSelectors !== "function")
) {
  console.error(
    "[selectors] reelsAdapter is missing. " +
      "Make sure reelsSlice.js exports reelsAdapter."
  );
}

if (
  __DEV__ &&
  (!chatAdapter || typeof chatAdapter.getSelectors !== "function")
) {
  console.error(
    "[selectors] chatAdapter is missing. " +
      "Make sure chatSlice.js exports chatAdapter."
  );
}

// ═══════════════════════════════════════════════
// REELS SELECTORS
// ═══════════════════════════════════════════════

const reelSel = reelsAdapter.getSelectors((s) => s.reels);

export const selectAllReels = reelSel.selectAll;
export const selectReelById = reelSel.selectById;

const selectReelsFeedIds = (s) => s.reels.feed.ids;
const selectReelsEntities = (s) => s.reels.entities;

export const selectFeedReels = createSelector(
  [selectReelsFeedIds, selectReelsEntities],
  (ids, entities) => ids.map((id) => entities[id]).filter(Boolean)
);

export const selectFeedIds = (s) => s.reels.feed.ids;
export const selectFeedStatus = (s) => s.reels.feed.status;
export const selectFeedHasMore = (s) => s.reels.feed.more;
export const selectFeedCursor = (s) => s.reels.feed.cursor;
export const selectFeedError = (s) => s.reels.feed.error;

export const selectReelsState = (s) => s.reels;
export const selectLikedById = (s) => s.reels.likedById;
export const selectSavedById = (s) => s.reels.savedById;
export const selectFollowStates = (s) => s.reels.followStates;

export const selectLiked = (s, id) =>
  Boolean(s.reels.likedById[id]);

export const selectSaved = (s, id) =>
  Boolean(s.reels.savedById[id]);

export const selectFollowing = (s, userId) =>
  s.reels.followStates[userId] === "following";

export const selectLikePending = (s, id) =>
  Boolean(s.reels.likePendingById[id]);

export const selectSavePending = (s, id) =>
  Boolean(s.reels.savePendingById[id]);

// ═══════════════════════════════════════════════
// CONNECTIONS SELECTORS
// ═══════════════════════════════════════════════

const connSel = connectionsAdapter.getSelectors(
  (s) => s.connections
);

export const selectAllConnections = connSel.selectAll;
export const selectConnectionById = connSel.selectById;

export const selectConnectionCounts = createSelector(
  [selectAllConnections],
  (list) => {
    const counts = {
      all: list.length,
      friend: 0,
      family: 0,
      other: 0,
    };

    list.forEach((person) => {
      const category = person.category;

      if (category === "friend") {
        counts.friend++;
      } else if (category === "family") {
        counts.family++;
      } else if (category) {
        counts.other++;
      }
    });

    return counts;
  }
);

export const selectConnectionsHasMore = (s) =>
  s.connections.hasMore;

export const selectConnectionsLoadingMore = (s) =>
  s.connections.loadingMore;

export const selectConnectionsCursor = (s) =>
  s.connections.cursor;

// ═══════════════════════════════════════════════
// NOTIFICATIONS SELECTORS
// ═══════════════════════════════════════════════

export const selectRequests = (s) =>
  s.notifications.requests;

export const selectActivity = notificationsActivityAdapter.getSelectors(
  (s) => s.notifications.activity
).selectAll;

export const selectBusyIds = (s) =>
  s.notifications.busyIds;

export const selectUnreadCount = createSelector(
  [selectRequests, selectActivity],
  (requests, activity) =>
    requests.length + activity.filter((n) => !n.is_read).length
);

// ═══════════════════════════════════════════════
// MOMENTS SELECTORS
// ═══════════════════════════════════════════════

export const selectMomentGroups = (s) =>
  s.moments.groups;

// ═══════════════════════════════════════════════
// CHAT SELECTORS
// ═══════════════════════════════════════════════

const chatSel = chatAdapter.getSelectors(
  (s) => s.chat
);

// Define static empty references to prevent unnecessary re-renders
const EMPTY_ARRAY = [];
const EMPTY_PRESENCE = Object.freeze({ online: false, lastSeen: null });

// Get all chat messages
export const selectAllChatMessages = chatSel.selectAll;

// Get chat message by ID
export const selectChatMessageById = (s, id) =>
  chatSel.selectById(s, String(id));

// Get chat messages for a specific peer (Memoized)
export const selectChatByPeer = createSelector(
  [
    (s, peerId) => s.chat.byPeer[String(peerId)],
    (s) => s.chat.entities,
  ],
  (bucket, entities) => {
    if (!bucket || !Array.isArray(bucket.order)) {
      return EMPTY_ARRAY;
    }
    return bucket.order
      .map((id) => entities[id])
      .filter(Boolean);
  }
);

// Get typing status
export const selectChatTyping = (s, peerId) =>
  Boolean(s.chat.typing[String(peerId)]);

// Get user presence (Memoized)
export const selectChatPresence = createSelector(
  [(s, peerId) => s.chat.presence[String(peerId)]],
  (presence) => presence || EMPTY_PRESENCE
);

// Get unread messages count
export const selectChatUnread = (s, peerId) =>
  s.chat.unread[String(peerId)] || 0;

// Get chat connection status
export const selectChatConnected = (s) =>
  Boolean(s.chat.chatConnected);

// Get complete chat state
export const selectChatState = (s) =>
  s.chat;

// Get chat entities
export const selectChatEntities = (s) =>
  s.chat.entities;

// Get chat peer buckets
export const selectChatByPeerState = (s) =>
  s.chat.byPeer;

// Get total unread messages (Memoized)
export const selectTotalChatUnread = createSelector(
  [(s) => s.chat.unread],
  (unread) =>
    Object.values(unread || {}).reduce(
      (total, count) => total + (Number(count) || 0),
      0
    )
);