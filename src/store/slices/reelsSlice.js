import { createSlice, createEntityAdapter } from "@reduxjs/toolkit";
import {
  fetchReelsFeed, fetchSavedReels,
  toggleReelLike, toggleReelSave, toggleReelFollow,
} from "./reelsThunks";
import {
  uniqueIds, normalizeReel, getCreatorId, hydrateReelState, mergeIncomingReels,
} from "./reelsHelpers";

export const adapter = createEntityAdapter({
  selectId: (reel) => reel.id,
});

const initialState = {
  ...adapter.getInitialState(),
  feed: {
    ids: [],
    cursor: null,
    repostOffset: 0,
    repostMore: true,
    more: true,
    status: "idle",
    error: null,
    lastFetchedAt: 0,
  },
  likedById: {},
  savedById: {},
  followStates: {},
  likePendingById: {},
  savePendingById: {},
  followPendingByUser: {},
};

const slice = createSlice({
  name: "reels",
  initialState,
  reducers: {
    setLiked(state, action) {
      const { id, on } = action.payload;
      if (id === undefined || id === null) return;
      state.likedById[id] = Boolean(on);
      const reel = state.entities[id];
      if (reel) reel.is_liked = Boolean(on);
    },
    setSaved(state, action) {
      const { id, save } = action.payload;
      if (id === undefined || id === null) return;
      state.savedById[id] = Boolean(save);
      const reel = state.entities[id];
      if (reel) reel.is_saved = Boolean(save);
    },
    setFollowState(state, action) {
      const { userId, state: fs } = action.payload;
      if (userId === undefined || userId === null) return;
      state.followStates[userId] = fs;
    },
    patchCreatorFollow(state, action) {
      const { userId, isFollowing } = action.payload;
      if (userId === undefined || userId === null) return;
      Object.values(state.entities).forEach((reel) => {
        if (String(getCreatorId(reel?.creator)) === String(userId)) {
          reel.creator.is_following = Boolean(isFollowing);
        }
      });
    },
    patchReel(state, action) {
      const { id, fields } = action.payload;
      if (id === undefined || id === null) return;
      const reel = state.entities[id];
      if (reel && fields) Object.assign(reel, fields);
    },
    removeFeedItem(state, action) {
      const id = action.payload;
      state.feed.ids = state.feed.ids.filter(
        (i) => String(i) !== String(id)
      );
      adapter.removeOne(state, id);
      delete state.likedById[id];
      delete state.savedById[id];
      delete state.likePendingById[id];
      delete state.savePendingById[id];
    },
    invalidateFeed(state) {
      state.feed.lastFetchedAt = 0;
    },
    resetReelsFeed(state) {
      state.feed = {
        ids: [], cursor: null, repostOffset: 0, repostMore: true,
        more: true, status: "idle", error: null, lastFetchedAt: 0,
      };
    },
    prependReelToFeed(state, action) {
      const reel = normalizeReel(action.payload);
      if (!reel) return;
      hydrateReelState(state, [reel]);
      adapter.upsertOne(state, reel);
      state.feed.ids = uniqueIds([reel.id, ...state.feed.ids]);
    },
    appendReelToFeed(state, action) {
      const reel = normalizeReel(action.payload);
      if (!reel) return;
      hydrateReelState(state, [reel]);
      adapter.upsertOne(state, reel);
      if (!state.feed.ids.includes(reel.id)) state.feed.ids.push(reel.id);
    },
    clearReels(state) {
      adapter.removeAll(state);
      state.feed = {
        ids: [], cursor: null, repostOffset: 0, repostMore: true,
        more: true, status: "idle", error: null, lastFetchedAt: 0,
      };
      state.likedById = {};
      state.savedById = {};
      state.followStates = {};
      state.likePendingById = {};
      state.savePendingById = {};
      state.followPendingByUser = {};
    },
  },
  extraReducers: (b) => {
    // FEED
    b.addCase(fetchReelsFeed.pending, (s) => {
      s.feed.status = "loading";
      s.feed.error = null;
    });
    b.addCase(fetchReelsFeed.fulfilled, (s, a) => {
      const { list, cursor, normalMore, repostOffset, repostMore, reset } = a.payload;
      hydrateReelState(s, list);
      const safe = mergeIncomingReels(s, list);
      adapter.upsertMany(s, safe);
      const incomingIds = safe.map((r) => r.id);
      s.feed.ids = reset
        ? uniqueIds(incomingIds)
        : uniqueIds([...s.feed.ids, ...incomingIds]);
      s.feed.cursor = cursor;
      s.feed.repostOffset = repostOffset;
      s.feed.repostMore = repostMore;
      s.feed.more = normalMore || repostMore;
      s.feed.status = "idle";
      s.feed.error = null;
      s.feed.lastFetchedAt = Date.now();
    });
    b.addCase(fetchReelsFeed.rejected, (s, a) => {
      if (a.meta.condition) return;
      s.feed.status = "idle";
      s.feed.error = a.error.message || "Failed to load reels";
    });

    // SAVED
    b.addCase(fetchSavedReels.fulfilled, (s, a) => {
      a.payload.forEach((id) => {
        s.savedById[id] = true;
        const reel = s.entities[id];
        if (reel && !s.savePendingById[id]) reel.is_saved = true;
      });
    });

    // LIKE
    b.addCase(toggleReelLike.pending, (s, a) => {
      const id = a.meta.arg?.reel?.id;
      if (id != null) s.likePendingById[id] = true;
    });
    b.addCase(toggleReelLike.fulfilled, (s, a) => {
      const { id, counts, on } = a.payload;
      const reel = s.entities[id];
      s.likedById[id] = on;
      if (reel) {
        if (counts && typeof counts === "object") Object.assign(reel, counts);
        reel.is_liked = on;
      }
      delete s.likePendingById[id];
    });
    b.addCase(toggleReelLike.rejected, (s, a) => {
      if (a.meta.condition) return;
      const id = a.meta.arg?.reel?.id;
      if (id != null) delete s.likePendingById[id];
    });

    // SAVE
    b.addCase(toggleReelSave.pending, (s, a) => {
      const id = a.meta.arg?.reel?.id;
      if (id != null) s.savePendingById[id] = true;
    });
    b.addCase(toggleReelSave.fulfilled, (s, a) => {
      const { id, save, save_count } = a.payload;
      s.savedById[id] = save;
      const reel = s.entities[id];
      if (reel) {
        reel.is_saved = save;
        if (typeof save_count === "number") reel.save_count = save_count;
      }
      delete s.savePendingById[id];
    });
    b.addCase(toggleReelSave.rejected, (s, a) => {
      if (a.meta.condition) return;
      const id = a.meta.arg?.reel?.id;
      if (id != null) delete s.savePendingById[id];
    });

    // FOLLOW
    b.addCase(toggleReelFollow.pending, (s, a) => {
      const uid = a.meta.arg?.userId;
      if (uid != null) s.followPendingByUser[uid] = true;
    });
    b.addCase(toggleReelFollow.fulfilled, (s, a) => {
      const { userId, state: fs } = a.payload;
      s.followStates[userId] = fs;
      delete s.followPendingByUser[userId];
    });
    b.addCase(toggleReelFollow.rejected, (s, a) => {
      const uid = a.meta.arg?.userId;
      if (uid != null) delete s.followPendingByUser[uid];
    });
  },
});

export const {
  setLiked, setSaved, setFollowState, patchCreatorFollow,
  patchReel, removeFeedItem, invalidateFeed, resetReelsFeed,
  prependReelToFeed, appendReelToFeed, clearReels,
} = slice.actions;

export { adapter as reelsAdapter };
export default slice.reducer;