const getCreatorId = (creator) =>
  creator?.user_id ?? creator?.id ?? null;

export const normalizeReel = (reel) => {
  if (!reel || reel.id === undefined || reel.id === null) return null;
  return reel;
};

export const uniqueIds = (ids) => [...new Set(ids)];

/**
 * Initialize UI state only for NEW reels.
 * Existing reels are skipped so background refreshes
 * cannot overwrite optimistic state.
 */
export const hydrateReelState = (state, reels) => {
  reels.forEach((reel) => {
    if (!reel || reel.id === undefined || reel.id === null) return;
    const id = reel.id;
    if (state.entities[id]) return; // not new

    const liked = reel.is_liked ?? reel.liked;
    if (typeof liked !== "undefined") {
      state.likedById[id] = Boolean(liked);
    }
    const saved = reel.is_saved ?? reel.saved;
    if (typeof saved !== "undefined") {
      state.savedById[id] = Boolean(saved);
    }
    const userId = getCreatorId(reel.creator);
    if (userId !== null) {
      const following = reel.creator?.is_following ?? reel.creator?.following;
      if (
        typeof following !== "undefined" &&
        typeof state.followStates[userId] === "undefined"
      ) {
        state.followStates[userId] = following ? "following" : "none";
      }
    }
  });
};

/**
 * Preserve local optimistic state while merging
 * incoming server data with existing entities.
 */
export const mergeIncomingReels = (state, reels) => {
  return reels.map((incoming) => {
    const id = incoming.id;
    const existing = state.entities[id];
    if (!existing) return incoming;

    const likePending = Boolean(state.likePendingById[id]);
    const savePending = Boolean(state.savePendingById[id]);
    const creatorId = getCreatorId(incoming.creator ?? existing.creator);
    const localFollowState =
      creatorId !== null ? state.followStates[creatorId] : undefined;

    const mergedCreator = {
      ...(existing.creator ?? {}),
      ...(incoming.creator ?? {}),
    };
    if (localFollowState !== undefined) {
      mergedCreator.is_following = localFollowState === "following";
    }

    return {
      ...existing,
      ...incoming,
      is_liked: likePending
        ? existing.is_liked
        : state.likedById[id] ?? incoming.is_liked,
      like_count: likePending
        ? existing.like_count
        : incoming.like_count ?? existing.like_count,
      likes_count: likePending
        ? existing.likes_count
        : incoming.likes_count ?? existing.likes_count,
      is_saved: savePending
        ? existing.is_saved
        : state.savedById[id] ?? incoming.is_saved,
      save_count: savePending
        ? existing.save_count
        : incoming.save_count ?? existing.save_count,
      creator: mergedCreator,
    };
  });
};

export { getCreatorId };