import { createSelector } from "@reduxjs/toolkit";
import { adapter as reelsAdapter } from "./reelsSlice";

const adapterSelectors = reelsAdapter.getSelectors((s) => s.reels);

export const selectAllReels = adapterSelectors.selectAll;
export const selectReelById = adapterSelectors.selectById;

const selectIds = (s) => s.reels.feed.ids;
const selectEntities = (s) => s.reels.entities;

export const selectFeedReels = createSelector(
  [selectIds, selectEntities],
  (ids, entities) => ids.map((id) => entities[id]).filter(Boolean)
);

export const selectFeedIds = (s) => s.reels.feed.ids;
export const selectFeedStatus = (s) => s.reels.feed.status;
export const selectFeedHasMore = (s) => s.reels.feed.more;
export const selectFeedCursor = (s) => s.reels.feed.cursor;
export const selectFeedError = (s) => s.reels.feed.error;

export const selectLiked = (s, id) => Boolean(s.reels.likedById[id]);
export const selectSaved = (s, id) => Boolean(s.reels.savedById[id]);
export const selectFollowing = (s, userId) =>
  s.reels.followStates[userId] === "following";
export const selectLikePending = (s, id) => Boolean(s.reels.likePendingById[id]);
export const selectSavePending = (s, id) => Boolean(s.reels.savePendingById[id]);
// src/store/slices/reelsSelectors.js
export {
  selectAllReels,
  selectReelById,
  selectFeedReels,
  selectFeedIds,
  selectFeedStatus,
  selectFeedHasMore,
  selectFeedCursor,
  selectFeedError,
  selectReelsState,
  selectLikedById,
  selectSavedById,
  selectFollowStates,
  selectLiked,
  selectSaved,
  selectFollowing,
  selectLikePending,
  selectSavePending,
} from "../selectors";