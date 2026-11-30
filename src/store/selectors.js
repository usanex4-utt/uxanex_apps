import { createSelector } from "@reduxjs/toolkit";

import { connectionsAdapter } from "./slices/connectionsSlice";
import { notificationsActivityAdapter } from "./slices/notificationsSlice";

// ─────────────────────────────────────────────
// REELS SELECTORS — re-exported from split file
// ─────────────────────────────────────────────
//
// Single source of truth. Do NOT redefine these here — duplicates
// break React memoization (two different selector instances).

export {
  // Entity adapter
  selectAllReels,
  selectReelById,

  // Feed
  selectFeedReels,
  selectFeedIds,
  selectFeedStatus,
  selectFeedHasMore,
  selectFeedCursor,
  selectFeedError,

  // Whole maps
  selectReelsState,
  selectLikedById,
  selectSavedById,
  selectFollowStates,

  // Per-id
  selectLiked,
  selectSaved,
  selectFollowing,
  selectLikePending,
  selectSavePending,
} from "./slices/reelsSelectors";

// ─────────────────────────────────────────────
// CONNECTIONS SELECTORS
// ─────────────────────────────────────────────

const connSel = connectionsAdapter.getSelectors((s) => s.connections);

export const selectAllConnections = connSel.selectAll;
export const selectConnectionById = connSel.selectById;

export const selectConnectionCounts = createSelector(
  [selectAllConnections],
  (list) => {
    const counts = {
      all: list.length,
      friend: 0,
      family: 0,
      // Fallback bucket for any new/unexpected category
      // so `all` never disagrees with the sum.
      other: 0,
    };

    list.forEach((person) => {
      const c = person.category;
      if (c && counts[c] !== undefined) {
        counts[c]++;
      } else if (c) {
        counts.other++;
      }
    });

    return counts;
  }
);

// ─────────────────────────────────────────────
// CONNECTIONS PAGINATION
// ─────────────────────────────────────────────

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