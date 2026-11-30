import { createAsyncThunk } from "@reduxjs/toolkit";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { normalizeReel } from "./reelsHelpers";

const PAGE = 10;

const getReelId = (id) => (id === undefined || id === null ? null : id);

// ─── FEED ──────────────────────────────────────────────

export const fetchReelsFeed = createAsyncThunk(
  "reels/fetchFeed",
  async ({ reset = false } = {}, { getState }) => {
    const feed = getState().reels.feed;
    const cursor = reset ? null : feed.cursor;
    const repostOffset = reset ? 0 : feed.repostOffset || 0;

    const params = new URLSearchParams();
    params.append("limit", String(PAGE));
    if (!reset && cursor !== null && cursor !== undefined) {
      params.append("cursor", String(cursor));
    }

    const shouldFetchNormal =
      reset || (cursor !== null && cursor !== undefined);
    const shouldFetchReposts = reset || feed.repostMore !== false;

    const normalPromise = shouldFetchNormal
      ? api(`${EP.reelsFeed}?${params.toString()}`)
      : Promise.resolve({ reels: [], next_cursor: null });

    const repostPromise = shouldFetchReposts
      ? api(`${EP.reelsFeedReposts}?limit=${PAGE}&offset=${repostOffset}`).catch(
          () => ({ reposts: [] })
        )
      : Promise.resolve({ reposts: [] });

    const [normalData, repostData] = await Promise.all([
      normalPromise,
      repostPromise,
    ]);

    const normalList = (normalData.reels || []).map(normalizeReel).filter(Boolean);
    const repostList = (repostData.reposts || [])
      .map(normalizeReel)
      .filter(Boolean)
      .map((reel) => ({ ...reel, is_repost: true }));

    const merged = [];
    const seen = new Map();
    const addReel = (reel) => {
      const key = String(reel.id);
      if (seen.has(key)) {
        const index = seen.get(key);
        merged[index] = { ...merged[index], ...reel, is_repost: true };
        return;
      }
      seen.set(key, merged.length);
      merged.push(reel);
    };

    for (let i = 0; i < Math.max(normalList.length, repostList.length); i++) {
      if (normalList[i]) addReel(normalList[i]);
      if (repostList[i]) addReel(repostList[i]);
    }

    const nextCursor = normalData.next_cursor ?? null;
    const repostItems = repostData.reposts || [];

    return {
      list: merged,
      cursor: nextCursor,
      normalMore: nextCursor !== null,
      repostOffset: repostOffset + repostItems.length,
      repostMore: repostItems.length >= PAGE,
      reset,
    };
  },
  {
    condition: ({ reset = false } = {}, { getState }) => {
      const feed = getState().reels.feed;
      if (feed.status === "loading") return false;
      if (!reset && !feed.more) return false;
      return true;
    },
  }
);

export const fetchSavedReels = createAsyncThunk("reels/fetchSaved", async () => {
  const data = await api(EP.reelsSaved);
  return (data.reels || [])
    .map((r) => r.id)
    .filter((id) => id !== undefined && id !== null);
});

// ─── LIKE ──────────────────────────────────────────────

export const toggleReelLike = createAsyncThunk(
  "reels/toggleLike",
  async ({ reel, on } = {}, { dispatch, getState, rejectWithValue }) => {
    const id = getReelId(reel?.id);
    if (id === null) return rejectWithValue("Invalid reel ID");

    const state = getState().reels;
    const entity = state.entities[id];
    const source = entity ?? reel ?? {};
    const currentlyLiked = Boolean(state.likedById[id]);
    const nextOn = typeof on === "boolean" ? on : !currentlyLiked;

    const previous = {
      liked: currentlyLiked,
      likeCount: source.like_count,
      likesCount: source.likes_count,
    };

    // Dispatch plain action objects — no circular import.
    dispatch({ type: "reels/setLiked", payload: { id, on: nextOn } });
    dispatch({
      type: "reels/patchReel",
      payload: {
        id,
        fields: {
          is_liked: nextOn,
          ...(typeof source.like_count === "number"
            ? { like_count: Math.max(0, source.like_count + (nextOn ? 1 : -1)) }
            : {}),
          ...(typeof source.likes_count === "number"
            ? { likes_count: Math.max(0, source.likes_count + (nextOn ? 1 : -1)) }
            : {}),
        },
      },
    });

    try {
      const data = await api(EP.reelLike(id), {
        method: nextOn ? "POST" : "DELETE",
      });
      return { id, counts: data, on: nextOn };
    } catch (error) {
      dispatch({
        type: "reels/setLiked",
        payload: { id, on: previous.liked },
      });
      dispatch({
        type: "reels/patchReel",
        payload: {
          id,
          fields: {
            is_liked: previous.liked,
            ...(previous.likeCount !== undefined ? { like_count: previous.likeCount } : {}),
            ...(previous.likesCount !== undefined ? { likes_count: previous.likesCount } : {}),
          },
        },
      });
      return rejectWithValue(error.message || "Could not update like");
    }
  },
  {
    condition: ({ reel } = {}, { getState }) => {
      const id = reel?.id;
      if (id === undefined || id === null) return false;
      return !getState().reels.likePendingById[id];
    },
  }
);

// ─── SAVE ──────────────────────────────────────────────

export const toggleReelSave = createAsyncThunk(
  "reels/toggleSave",
  async ({ reel, save } = {}, { dispatch, getState, rejectWithValue }) => {
    const id = getReelId(reel?.id);
    if (id === null) return rejectWithValue("Invalid reel ID");

    const state = getState().reels;
    const entity = state.entities[id];
    const source = entity ?? reel ?? {};
    const currentlySaved = Boolean(state.savedById[id]);
    const nextSave = typeof save === "boolean" ? save : !currentlySaved;
    const previous = { saved: currentlySaved, saveCount: source.save_count };

    dispatch({ type: "reels/setSaved", payload: { id, save: nextSave } });
    dispatch({
      type: "reels/patchReel",
      payload: {
        id,
        fields: {
          is_saved: nextSave,
          ...(typeof source.save_count === "number"
            ? { save_count: Math.max(0, source.save_count + (nextSave ? 1 : -1)) }
            : {}),
        },
      },
    });

    try {
      const data = await api(EP.reelSave(id), {
        method: nextSave ? "POST" : "DELETE",
      });
      return { id, save: nextSave, save_count: data.save_count };
    } catch (error) {
      dispatch({ type: "reels/setSaved", payload: { id, save: previous.saved } });
      dispatch({
        type: "reels/patchReel",
        payload: {
          id,
          fields: {
            is_saved: previous.saved,
            ...(previous.saveCount !== undefined ? { save_count: previous.saveCount } : {}),
          },
        },
      });
      return rejectWithValue(error.message || "Could not update saved reel");
    }
  },
  {
    condition: ({ reel } = {}, { getState }) => {
      const id = reel?.id;
      if (id === undefined || id === null) return false;
      return !getState().reels.savePendingById[id];
    },
  }
);

// ─── FOLLOW ────────────────────────────────────────────

export const toggleReelFollow = createAsyncThunk(
  "reels/toggleFollow",
  async ({ userId, on } = {}, { dispatch, getState, rejectWithValue }) => {
    if (userId === undefined || userId === null) {
      return rejectWithValue("Invalid user ID");
    }
    const state = getState().reels;
    const previous = state.followStates[userId] ?? "none";
    const currentlyFollowing = previous === "following";
    const nextOn = typeof on === "boolean" ? on : !currentlyFollowing;
    const nextState = nextOn ? "following" : "none";

    dispatch({ type: "reels/setFollowState", payload: { userId, state: nextState } });
    dispatch({
      type: "reels/patchCreatorFollow",
      payload: { userId, isFollowing: nextOn },
    });

    try {
      const data = await api(EP.follow, {
        method: nextOn ? "POST" : "DELETE",
        body: { user_id: userId },
      });
      return { userId, state: nextState, data };
    } catch (error) {
      dispatch({
        type: "reels/setFollowState",
        payload: { userId, state: previous },
      });
      dispatch({
        type: "reels/patchCreatorFollow",
        payload: { userId, isFollowing: currentlyFollowing },
      });
      return rejectWithValue(error.message || "Could not update follow");
    }
  },
  {
    condition: ({ userId } = {}, { getState }) => {
      if (userId === undefined || userId === null) return false;
      return !getState().reels.followPendingByUser[userId];
    },
  }
);