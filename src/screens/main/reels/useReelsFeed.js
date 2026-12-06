import { useCallback, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  fetchReelsFeed,
  fetchSavedReels,
} from "../../../store/slices/reelsThunks";

import {
  selectFeedReels,
  selectLikedById,
  selectSavedById,
  selectFollowStates,
} from "../../../store/selectors";

export function useReelsFeed(user) {
  const dispatch = useDispatch();

  const userId =
    typeof user?.user_id === "string"
      ? user.user_id.trim()
      : "";

  const reels = useSelector(selectFeedReels);
  const liked = useSelector(selectLikedById);
  const saved = useSelector(selectSavedById);
  const followStates = useSelector(selectFollowStates);

  const loading = useSelector(
    (state) => state.reels.feed.status === "loading"
  );

  const more = useSelector(
    (state) => state.reels.feed.more
  );

  const lastFetched = useSelector(
    (state) => state.reels.feed.lastFetchedAt
  );

  const fetching = useRef(false);
  const [hasAttempted, setHasAttempted] = useState(false);

  const fetchPage = useCallback(
    async (reset = false) => {
      // Auth not loaded yet → silently skip
      if (!user) {
        return;
      }

      // User exists but user_id missing → real error
      if (!userId) {
        console.error(
          "[ReelsFeed] user exists but user_id is missing. " +
            "This is a backend auth payload bug. user:",
          user
        );
        return;
      }

      if (fetching.current) {
        return;
      }

      fetching.current = true;

      try {
        const result = await dispatch(
          fetchReelsFeed({
            reset,
            userId,
          })
        ).unwrap();

        setHasAttempted(true);

        return result;
      } catch (error) {
        console.error(
          "[ReelsFeed] Fetch failed:",
          error?.message || error
        );

        setHasAttempted(true);

        return null;
      } finally {
        fetching.current = false;
      }
    },
    [dispatch, userId, user]
  );

  const loadSaved = useCallback(() => {
    dispatch(fetchSavedReels());
  }, [dispatch]);

  return {
    reels,
    liked,
    saved,
    followStates,

    loading,
    more,
    lastFetched,

    fetching,
    hasAttempted,

    fetchPage,
    loadSaved,

    dispatch,
  };
}