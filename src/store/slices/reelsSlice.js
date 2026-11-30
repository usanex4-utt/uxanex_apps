
import {
  createSlice,
  createAsyncThunk,
  createEntityAdapter,
  createSelector,
} from "@reduxjs/toolkit";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

/* ─────────────────────────────────────
   CONFIG
───────────────────────────────────── */

const PAGE = 10;

const adapter = createEntityAdapter({
  selectId: (reel) => reel.id,
});

/* ─────────────────────────────────────
   HELPERS
───────────────────────────────────── */

const uniqueIds = (ids) => [...new Set(ids)];

const getReelId = (id) => {
  if (id === undefined || id === null) return null;
  return id;
};

const normalizeReel = (reel) => {
  if (!reel || reel.id === undefined || reel.id === null) {
    return null;
  }

  return reel;
};

const getCreatorId = (creator) =>
  creator?.user_id ?? creator?.id ?? null;

/* ─────────────────────────────────────
   HYDRATE REEL UI STATE
───────────────────────────────────── */

/**
 * Initialize UI state only for new reels.
 *
 * Existing reels are skipped so background feed
 * refreshes cannot overwrite optimistic state.
 */
const hydrateReelState = (state, reels) => {
  reels.forEach((reel) => {
    if (!reel || reel.id === undefined || reel.id === null) {
      return;
    }

    const id = reel.id;

    const isNew = !state.entities[id];

    if (!isNew) return;

    const liked = reel.is_liked ?? reel.liked;

    if (typeof liked !== "undefined") {
      state.likedById[id] = Boolean(liked);
    }

    const saved = reel.is_saved ?? reel.saved;

    if (typeof saved !== "undefined") {
      state.savedById[id] = Boolean(saved);
    }

    const creator = reel.creator;
    const userId = getCreatorId(creator);

    if (userId !== null) {
      const following =
        creator.is_following ?? creator.following;

      if (
        typeof following !== "undefined" &&
        typeof state.followStates[userId] === "undefined"
      ) {
        state.followStates[userId] = following
          ? "following"
          : "none";
      }
    }
  });
};

/* ─────────────────────────────────────
   MERGE FEED REELS
───────────────────────────────────── */

/**
 * Preserve local optimistic state while merging
 * incoming server data with existing entities.
 */
const mergeIncomingReels = (state, reels) => {
  return reels.map((incoming) => {
    const id = incoming.id;
    const existing = state.entities[id];

    if (!existing) {
      return incoming;
    }

    const likePending = Boolean(state.likePendingById[id]);
    const savePending = Boolean(state.savePendingById[id]);

    const creatorId = getCreatorId(
      incoming.creator ?? existing.creator
    );

    const localFollowState =
      creatorId !== null
        ? state.followStates[creatorId]
        : undefined;

    const incomingCreator = incoming.creator ?? {};
    const existingCreator = existing.creator ?? {};

    const mergedCreator = {
      ...existingCreator,
      ...incomingCreator,
    };

    if (localFollowState !== undefined) {
      mergedCreator.is_following =
        localFollowState === "following";
    }

    return {
      ...existing,
      ...incoming,

      // Preserve local like state.
      is_liked:
        likePending
          ? existing.is_liked
          : state.likedById[id] ?? incoming.is_liked,

      like_count:
        likePending
          ? existing.like_count
          : incoming.like_count ?? existing.like_count,

      likes_count:
        likePending
          ? existing.likes_count
          : incoming.likes_count ?? existing.likes_count,

      // Preserve local save state.
      is_saved:
        savePending
          ? existing.is_saved
          : state.savedById[id] ?? incoming.is_saved,

      save_count:
        savePending
          ? existing.save_count
          : incoming.save_count ?? existing.save_count,

      creator: mergedCreator,
    };
  });
};

/* ─────────────────────────────────────
   FETCH REELS FEED
───────────────────────────────────── */

export const fetchReelsFeed = createAsyncThunk(
  "reels/fetchFeed",

  async ({ reset = false } = {}, { getState }) => {
    const feed = getState().reels.feed;

    const cursor = reset ? null : feed.cursor;

    const repostOffset = reset
      ? 0
      : feed.repostOffset || 0;

    const params = new URLSearchParams();

    params.append("limit", String(PAGE));

    if (
      !reset &&
      cursor !== null &&
      cursor !== undefined
    ) {
      params.append("cursor", String(cursor));
    }

    const shouldFetchNormal =
      reset || (cursor !== null && cursor !== undefined);

    const shouldFetchReposts =
      reset || feed.repostMore !== false;

    const normalPromise = shouldFetchNormal
      ? api(`${EP.reelsFeed}?${params.toString()}`)
      : Promise.resolve({
          reels: [],
          next_cursor: null,
        });

    const repostPromise = shouldFetchReposts
      ? api(
          `${EP.reelsFeedReposts}?limit=${PAGE}&offset=${repostOffset}`
        ).catch(() => ({
          reposts: [],
        }))
      : Promise.resolve({
          reposts: [],
        });

    const [normalData, repostData] = await Promise.all([
      normalPromise,
      repostPromise,
    ]);

    const normalList = (normalData.reels || [])
      .map(normalizeReel)
      .filter(Boolean);

    const repostList = (repostData.reposts || [])
      .map(normalizeReel)
      .filter(Boolean)
      .map((reel) => ({
        ...reel,
        is_repost: true,
      }));

    // Interleave normal reels and reposts.
    const merged = [];
    const seen = new Map();

    const addReel = (reel) => {
      const key = String(reel.id);

      if (seen.has(key)) {
        const index = seen.get(key);

        merged[index] = {
          ...merged[index],
          ...reel,
          is_repost: true,
        };

        return;
      }

      seen.set(key, merged.length);
      merged.push(reel);
    };

    for (
      let i = 0;
      i < Math.max(normalList.length, repostList.length);
      i++
    ) {
      if (normalList[i]) {
        addReel(normalList[i]);
      }

      if (repostList[i]) {
        addReel(repostList[i]);
      }
    }

    const nextCursor = normalData.next_cursor ?? null;

    const repostItems = repostData.reposts || [];

    const nextRepostOffset =
      repostOffset + repostItems.length;

    return {
      list: merged,
      cursor: nextCursor,
      normalMore: nextCursor !== null,
      repostOffset: nextRepostOffset,
      repostMore: repostItems.length >= PAGE,
      reset,
    };
  },

  {
    condition: ({ reset = false } = {}, { getState }) => {
      const feed = getState().reels.feed;

      // Prevent duplicate simultaneous requests.
      if (feed.status === "loading") {
        return false;
      }

      if (!reset && !feed.more) {
        return false;
      }

      return true;
    },
  }
);

/* ─────────────────────────────────────
   FETCH SAVED REELS
───────────────────────────────────── */

export const fetchSavedReels = createAsyncThunk(
  "reels/fetchSaved",

  async () => {
    const data = await api(EP.reelsSaved);

    return (data.reels || [])
      .map((reel) => reel.id)
      .filter((id) => id !== undefined && id !== null);
  }
);

/* ─────────────────────────────────────
   TOGGLE REEL LIKE
───────────────────────────────────── */

export const toggleReelLike = createAsyncThunk(
  "reels/toggleLike",

  async (
    { reel, on } = {},
    { dispatch, getState, rejectWithValue }
  ) => {
    const id = getReelId(reel?.id);

    if (id === null) {
      return rejectWithValue("Invalid reel ID");
    }

    const state = getState().reels;

    const entity = state.entities[id];

    const source = entity ?? reel ?? {};

    const currentlyLiked = Boolean(state.likedById[id]);

    const nextOn =
      typeof on === "boolean"
        ? on
        : !currentlyLiked;

    const previous = {
      liked: currentlyLiked,
      likeCount: source.like_count,
      likesCount: source.likes_count,
    };

    // Optimistic UI update.
    dispatch(setLiked({ id, on: nextOn }));

    dispatch(
      patchReel({
        id,
        fields: {
          is_liked: nextOn,

          ...(typeof source.like_count === "number"
            ? {
                like_count: Math.max(
                  0,
                  source.like_count + (nextOn ? 1 : -1)
                ),
              }
            : {}),

          ...(typeof source.likes_count === "number"
            ? {
                likes_count: Math.max(
                  0,
                  source.likes_count + (nextOn ? 1 : -1)
                ),
              }
            : {}),
        },
      })
    );

    try {
      const data = await api(EP.reelLike(id), {
        method: nextOn ? "POST" : "DELETE",
      });

      return {
        id,
        counts: data,
        on: nextOn,
      };
    } catch (error) {
      // Rollback optimistic update.
      dispatch(
        setLiked({
          id,
          on: previous.liked,
        })
      );

      dispatch(
        patchReel({
          id,
          fields: {
            is_liked: previous.liked,

            ...(previous.likeCount !== undefined
              ? { like_count: previous.likeCount }
              : {}),

            ...(previous.likesCount !== undefined
              ? { likes_count: previous.likesCount }
              : {}),
          },
        })
      );

      return rejectWithValue(
        error.message || "Could not update like"
      );
    }
  }
);

/* ─────────────────────────────────────
   TOGGLE REEL SAVE
───────────────────────────────────── */

export const toggleReelSave = createAsyncThunk(
  "reels/toggleSave",

  async (
    { reel, save } = {},
    { dispatch, getState, rejectWithValue }
  ) => {
    const id = getReelId(reel?.id);

    if (id === null) {
      return rejectWithValue("Invalid reel ID");
    }

    const state = getState().reels;

    const entity = state.entities[id];

    const source = entity ?? reel ?? {};

    const currentlySaved = Boolean(state.savedById[id]);

    const nextSave =
      typeof save === "boolean"
        ? save
        : !currentlySaved;

    const previous = {
      saved: currentlySaved,
      saveCount: source.save_count,
    };

    // Optimistic UI update.
    dispatch(
      setSaved({
        id,
        save: nextSave,
      })
    );

    dispatch(
      patchReel({
        id,
        fields: {
          is_saved: nextSave,

          ...(typeof source.save_count === "number"
            ? {
                save_count: Math.max(
                  0,
                  source.save_count + (nextSave ? 1 : -1)
                ),
              }
            : {}),
        },
      })
    );

    try {
      const data = await api(EP.reelSave(id), {
        method: nextSave ? "POST" : "DELETE",
      });

      return {
        id,
        save: nextSave,
        save_count: data.save_count,
      };
    } catch (error) {
      // Rollback optimistic update.
      dispatch(
        setSaved({
          id,
          save: previous.saved,
        })
      );

      dispatch(
        patchReel({
          id,
          fields: {
            is_saved: previous.saved,

            ...(previous.saveCount !== undefined
              ? { save_count: previous.saveCount }
              : {}),
          },
        })
      );

      return rejectWithValue(
        error.message || "Could not update saved reel"
      );
    }
  }
);

/* ─────────────────────────────────────
   TOGGLE FOLLOW
───────────────────────────────────── */

export const toggleReelFollow = createAsyncThunk(
  "reels/toggleFollow",

  async (
    { userId, on } = {},
    { dispatch, getState, rejectWithValue }
  ) => {
    if (userId === undefined || userId === null) {
      return rejectWithValue("Invalid user ID");
    }

    const state = getState().reels;

    const previous =
      state.followStates[userId] ?? "none";

    const currentlyFollowing =
      previous === "following";

    const nextOn =
      typeof on === "boolean"
        ? on
        : !currentlyFollowing;

    const nextState = nextOn
      ? "following"
      : "none";

    // Optimistic UI update.
    dispatch(
      setFollowState({
        userId,
        state: nextState,
      })
    );

    dispatch(
      patchCreatorFollow({
        userId,
        isFollowing: nextOn,
      })
    );

    try {
      const data = await api(
        `/api/users/${userId}/follow`,
        {
          method: nextOn ? "POST" : "DELETE",
        }
      );

      return {
        userId,
        state: nextState,
        data,
      };
    } catch (error) {
      // Rollback optimistic update.
      dispatch(
        setFollowState({
          userId,
          state: previous,
        })
      );

      dispatch(
        patchCreatorFollow({
          userId,
          isFollowing: currentlyFollowing,
        })
      );

      return rejectWithValue(
        error.message || "Could not update follow"
      );
    }
  }
);

/* ─────────────────────────────────────
   INITIAL STATE
───────────────────────────────────── */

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

  // Track mutations while API requests are running.
  likePendingById: {},

  savePendingById: {},
};

/* ─────────────────────────────────────
   SLICE
───────────────────────────────────── */

const slice = createSlice({
  name: "reels",

  initialState,

  reducers: {
    // LIKE STATE
    setLiked(state, action) {
      const { id, on } = action.payload;

      if (id === undefined || id === null) return;

      state.likedById[id] = Boolean(on);

      const reel = state.entities[id];

      if (reel) {
        reel.is_liked = Boolean(on);
      }
    },

    // SAVE STATE
    setSaved(state, action) {
      const { id, save } = action.payload;

      if (id === undefined || id === null) return;

      state.savedById[id] = Boolean(save);

      const reel = state.entities[id];

      if (reel) {
        reel.is_saved = Boolean(save);
      }
    },

    // FOLLOW STATE
    setFollowState(state, action) {
      const { userId, state: followState } = action.payload;

      if (userId === undefined || userId === null) return;

      state.followStates[userId] = followState;
    },

    // PATCH CREATOR FOLLOW
    patchCreatorFollow(state, action) {
      const { userId, isFollowing } = action.payload;

      if (userId === undefined || userId === null) return;

      Object.values(state.entities).forEach((reel) => {
        const creatorId = getCreatorId(reel?.creator);

        if (String(creatorId) === String(userId)) {
          reel.creator.is_following = Boolean(isFollowing);
        }
      });
    },

    // PATCH REEL
    patchReel(state, action) {
      const { id, fields } = action.payload;

      if (id === undefined || id === null) return;

      const reel = state.entities[id];

      if (reel && fields) {
        Object.assign(reel, fields);
      }
    },

    // REMOVE REEL
    removeFeedItem(state, action) {
      const id = action.payload;

      state.feed.ids = state.feed.ids.filter(
        (itemId) => itemId !== id
      );

      adapter.removeOne(state, id);

      delete state.likedById[id];
      delete state.savedById[id];
      delete state.likePendingById[id];
      delete state.savePendingById[id];
    },

    // INVALIDATE FEED
    invalidateFeed(state) {
      state.feed.lastFetchedAt = 0;
    },

    // RESET FEED
    resetReelsFeed(state) {
      state.feed.ids = [];
      state.feed.cursor = null;
      state.feed.repostOffset = 0;
      state.feed.repostMore = true;
      state.feed.more = true;
      state.feed.status = "idle";
      state.feed.error = null;
      state.feed.lastFetchedAt = 0;
    },

    // INSERT NEW REEL
    prependReelToFeed(state, action) {
      const reel = normalizeReel(action.payload);

      if (!reel) return;

      hydrateReelState(state, [reel]);

      adapter.upsertOne(state, reel);

      state.feed.ids = uniqueIds([
        reel.id,
        ...state.feed.ids,
      ]);
    },

    // APPEND REEL
    appendReelToFeed(state, action) {
      const reel = normalizeReel(action.payload);

      if (!reel) return;

      hydrateReelState(state, [reel]);

      adapter.upsertOne(state, reel);

      if (!state.feed.ids.includes(reel.id)) {
        state.feed.ids.push(reel.id);
      }
    },

    // CLEAR REELS
    clearReels(state) {
      adapter.removeAll(state);

      state.feed = {
        ids: [],
        cursor: null,
        repostOffset: 0,
        repostMore: true,
        more: true,
        status: "idle",
        error: null,
        lastFetchedAt: 0,
      };

      state.likedById = {};
      state.savedById = {};
      state.followStates = {};
      state.likePendingById = {};
      state.savePendingById = {};
    },
  },

  /* ─────────────────────────────────
     ASYNC REDUCERS
  ───────────────────────────────── */

  extraReducers: (builder) => {
    // ───────────────────────────────
    // FETCH FEED PENDING
    // ───────────────────────────────

    builder.addCase(
      fetchReelsFeed.pending,
      (state) => {
        state.feed.status = "loading";
        state.feed.error = null;
      }
    );

    // ───────────────────────────────
    // FETCH FEED SUCCESS
    // ───────────────────────────────

    builder.addCase(
      fetchReelsFeed.fulfilled,
      (state, action) => {
        const {
          list,
          cursor,
          normalMore,
          repostOffset,
          repostMore,
          reset,
        } = action.payload;

        // Hydrate new reels before merging.
        hydrateReelState(state, list);

        // Preserve optimistic state during refresh.
        const safeList = mergeIncomingReels(
          state,
          list
        );

        adapter.upsertMany(state, safeList);

        const incomingIds = safeList.map(
          (reel) => reel.id
        );

        if (reset) {
          state.feed.ids = uniqueIds(incomingIds);
        } else {
          state.feed.ids = uniqueIds([
            ...state.feed.ids,
            ...incomingIds,
          ]);
        }

        state.feed.cursor = cursor;
        state.feed.repostOffset = repostOffset;
        state.feed.repostMore = repostMore;

        state.feed.more =
          normalMore || repostMore;

        state.feed.status = "idle";
        state.feed.error = null;
        state.feed.lastFetchedAt = Date.now();
      }
    );

    // ───────────────────────────────
    // FETCH FEED FAILED
    // ───────────────────────────────

    builder.addCase(
      fetchReelsFeed.rejected,
      (state, action) => {
        if (action.meta.condition) return;

        state.feed.status = "idle";

        state.feed.error =
          action.error.message || "Failed to load reels";
      }
    );

    // ───────────────────────────────
    // FETCH SAVED REELS SUCCESS
    // ───────────────────────────────

    builder.addCase(
      fetchSavedReels.fulfilled,
      (state, action) => {
        // Merge instead of replacing the map.
        // This protects optimistic save changes.

        action.payload.forEach((id) => {
          state.savedById[id] = true;

          const reel = state.entities[id];

          if (reel && !state.savePendingById[id]) {
            reel.is_saved = true;
          }
        });
      }
    );

    // ───────────────────────────────
    // LIKE REQUEST PENDING
    // ───────────────────────────────

    builder.addCase(
      toggleReelLike.pending,
      (state, action) => {
        const id = action.meta.arg?.reel?.id;

        if (id === undefined || id === null) return;

        state.likePendingById[id] = true;
      }
    );

    // ───────────────────────────────
    // LIKE SUCCESS
    // ───────────────────────────────

    builder.addCase(
      toggleReelLike.fulfilled,
      (state, action) => {
        const { id, counts, on } = action.payload;

        const reel = state.entities[id];

        state.likedById[id] = on;

        if (reel) {
          if (counts && typeof counts === "object") {
            Object.assign(reel, counts);
          }

          // Keep the confirmed local state.
          reel.is_liked = on;
        }

        delete state.likePendingById[id];
      }
    );

    // ───────────────────────────────
    // LIKE FAILED
    // ───────────────────────────────

    builder.addCase(
      toggleReelLike.rejected,
      (state, action) => {
        if (action.meta.condition) return;

        const id = action.meta.arg?.reel?.id;

        if (id === undefined || id === null) return;

        delete state.likePendingById[id];
      }
    );

    // ───────────────────────────────
    // SAVE REQUEST PENDING
    // ───────────────────────────────

    builder.addCase(
      toggleReelSave.pending,
      (state, action) => {
        const id = action.meta.arg?.reel?.id;

        if (id === undefined || id === null) return;

        state.savePendingById[id] = true;
      }
    );

    // ───────────────────────────────
    // SAVE SUCCESS
    // ───────────────────────────────

    builder.addCase(
      toggleReelSave.fulfilled,
      (state, action) => {
        const { id, save, save_count } = action.payload;

        state.savedById[id] = save;

        const reel = state.entities[id];

        if (reel) {
          reel.is_saved = save;

          if (typeof save_count === "number") {
            reel.save_count = save_count;
          }
        }

        delete state.savePendingById[id];
      }
    );

    // ───────────────────────────────
    // SAVE FAILED
    // ───────────────────────────────

    builder.addCase(
      toggleReelSave.rejected,
      (state, action) => {
        if (action.meta.condition) return;

        const id = action.meta.arg?.reel?.id;

        if (id === undefined || id === null) return;

        delete state.savePendingById[id];
      }
    );

    // ───────────────────────────────
    // FOLLOW SUCCESS
    // ───────────────────────────────

    builder.addCase(
      toggleReelFollow.fulfilled,
      (state, action) => {
        const { userId, state: followState } =
          action.payload;

        state.followStates[userId] = followState;
      }
    );

    // FOLLOW FAILED
    // Rollback is handled inside the thunk.
    builder.addCase(
      toggleReelFollow.rejected,
      () => {}
    );
  },
});

/* ─────────────────────────────────────
   EXPORT ACTIONS
───────────────────────────────────── */

export const {
  setLiked,
  setSaved,
  setFollowState,
  patchCreatorFollow,
  patchReel,
  removeFeedItem,
  invalidateFeed,
  resetReelsFeed,
  prependReelToFeed,
  appendReelToFeed,
  clearReels,
} = slice.actions;

/* ─────────────────────────────────────
   ADAPTER EXPORTS
───────────────────────────────────── */

export const reelsAdapter = adapter;

export const reelsSelectors = adapter.getSelectors(
  (state) => state.reels
);

/* ─────────────────────────────────────
   MEMOIZED SELECTORS
───────────────────────────────────── */

// Individual reel.
export const selectReelById = (state, id) =>
  state.reels.entities[id];

// Narrow memoization inputs.
const selectReelsFeedIds = (state) =>
  state.reels.feed.ids;

const selectReelsEntities = (state) =>
  state.reels.entities;

// IMPORTANT:
// Recalculates only when feed IDs or entities change.
export const selectFeedReels = createSelector(
  [selectReelsFeedIds, selectReelsEntities],
  (ids, entities) =>
    ids.map((id) => entities[id]).filter(Boolean)
);

// Feed IDs.
export const selectFeedIds = (state) =>
  state.reels.feed.ids;

// Feed status.
export const selectFeedStatus = (state) =>
  state.reels.feed.status;

// Pagination.
export const selectFeedHasMore = (state) =>
  state.reels.feed.more;

export const selectFeedCursor = (state) =>
  state.reels.feed.cursor;

// Feed errors.
export const selectFeedError = (state) =>
  state.reels.feed.error;

// Like state.
export const selectLiked = (state, id) =>
  Boolean(state.reels.likedById[id]);

// Save state.
export const selectSaved = (state, id) =>
  Boolean(state.reels.savedById[id]);

// Follow state.
export const selectFollowing = (state, userId) =>
  state.reels.followStates[userId] === "following";

// Pending states.
export const selectLikePending = (state, id) =>
  Boolean(state.reels.likePendingById[id]);

export const selectSavePending = (state, id) =>
  Boolean(state.reels.savePendingById[id]);

/* ─────────────────────────────────────
   REDUCER
───────────────────────────────────── */

export default slice.reducer;
