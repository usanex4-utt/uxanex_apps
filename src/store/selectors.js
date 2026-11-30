
import { createSelector } from "@reduxjs/toolkit";

import { connectionsAdapter } from "./slices/connectionsSlice";
import { reelsAdapter } from "./slices/reelsSlice";
import { notificationsActivityAdapter } from "./slices/notificationsSlice";

// ─────────────────────────────────────────────
// CONNECTIONS SELECTORS
// ─────────────────────────────────────────────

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
    };

    list.forEach((person) => {
      if (
        person.category &&
        counts[person.category] !== undefined
      ) {
        counts[person.category]++;
      }
    });

    return counts;
  }
);

// ─────────────────────────────────────────────
// CONNECTIONS PAGINATION SELECTORS
// ─────────────────────────────────────────────

export const selectConnectionsHasMore = (s) =>
  s.connections.hasMore;

export const selectConnectionsLoadingMore = (s) =>
  s.connections.loadingMore;

export const selectConnectionsCursor = (s) =>
  s.connections.cursor;

// ─────────────────────────────────────────────
// NOTIFICATIONS SELECTORS
// ─────────────────────────────────────────────

export const selectRequests = (s) =>
  s.notifications.requests;

export const selectActivity = notificationsActivityAdapter
  .getSelectors((s) => s.notifications.activity)
  .selectAll;

export const selectBusyIds = (s) =>
  s.notifications.busyIds;

export const selectUnreadCount = createSelector(
  [selectRequests, selectActivity],
  (requests, activity) => {
    return (
      requests.length +
      activity.filter(
        (notification) => !notification.is_read
      ).length
    );
  }
);

// ─────────────────────────────────────────────
// REELS SELECTORS
// ─────────────────────────────────────────────

export const selectReelsState = (s) => s.reels;

const selectReelsFeedIds = (s) =>
  s.reels.feed.ids;

const selectReelsEntities = (s) =>
  s.reels.entities;

export const selectFeedReels = createSelector(
  [selectReelsFeedIds, selectReelsEntities],
  (ids, entities) =>
    ids.map((id) => entities[id]).filter(Boolean)
);

export const selectLikedById = (s) =>
  s.reels.likedById;

export const selectSavedById = (s) =>
  s.reels.savedById;

export const selectFollowStates = (s) =>
  s.reels.followStates;

// Entity adapter selectors

const reelSelectors = reelsAdapter.getSelectors(
  (state) => state.reels
);

export const selectAllReels = reelSelectors.selectAll;

export const selectReelById = reelSelectors.selectById;

// ─────────────────────────────────────────────
// MOMENTS SELECTORS
// ─────────────────────────────────────────────

export const selectMomentGroups = (s) =>
  s.moments.groups;
