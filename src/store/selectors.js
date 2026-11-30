import { createSelector } from "@reduxjs/toolkit";

import { connectionsAdapter } from "./slices/connectionsSlice";
import { reelsAdapter } from "./slices/reelsSlice";
import { notificationsActivityAdapter } from "./slices/notificationsSlice";

// ═══════════════════════════════════════════════
// SAFETY: fail loud if the reels adapter is missing
// ═══════════════════════════════════════════════
if (__DEV__ && (!reelsAdapter || typeof reelsAdapter.getSelectors !== "function")) {
  console.error(
    "[selectors] reelsAdapter is missing. " +
    "Make sure src/store/slices/reelsSlice.js exports `reelsAdapter` (or `adapter`)."
  );
}

// ─────────────────────────────────────────────
// REELS SELECTORS (single source of truth)
// ─────────────────────────────────────────────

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

export const selectLiked = (s, id) => Boolean(s.reels.likedById[id]);
export const selectSaved = (s, id) => Boolean(s.reels.savedById[id]);
export const selectFollowing = (s, userId) =>
  s.reels.followStates[userId] === "following";
export const selectLikePending = (s, id) => Boolean(s.reels.likePendingById[id]);
export const selectSavePending = (s, id) => Boolean(s.reels.savePendingById[id]);

// ─────────────────────────────────────────────
// CONNECTIONS SELECTORS
// ─────────────────────────────────────────────

const connSel = connectionsAdapter.getSelectors((s) => s.connections);

export const selectAllConnections = connSel.selectAll;
export const selectConnectionById = connSel.selectById;

export const selectConnectionCounts = createSelector(
  [selectAllConnections],
  (list) => {
    const counts = { all: list.length, friend: 0, family: 0, other: 0 };
    list.forEach((person) => {
      const c = person.category;
      if (c && counts[c] !== undefined) counts[c]++;
      else if (c) counts.other++;
    });
    return counts;
  }
);

export const selectConnectionsHasMore = (s) => s.connections.hasMore;
export const selectConnectionsLoadingMore = (s) => s.connections.loadingMore;
export const selectConnectionsCursor = (s) => s.connections.cursor;

// ─────────────────────────────────────────────
// NOTIFICATIONS SELECTORS
// ─────────────────────────────────────────────

export const selectRequests = (s) => s.notifications.requests;

export const selectActivity = notificationsActivityAdapter.getSelectors(
  (s) => s.notifications.activity
).selectAll;

export const selectBusyIds = (s) => s.notifications.busyIds;

export const selectUnreadCount = createSelector(
  [selectRequests, selectActivity],
  (requests, activity) =>
    requests.length + activity.filter((n) => !n.is_read).length
);

// ─────────────────────────────────────────────
// MOMENTS SELECTORS
// ─────────────────────────────────────────────

export const selectMomentGroups = (s) => s.moments.groups;