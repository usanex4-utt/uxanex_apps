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

/**
 * Pure Redux layer for the reels feed.
 * Handles selectors, pagination, saved-reels prefetch, and first-load tracking.
 */
export function useReelsFeed() {
  const dispatch = useDispatch();

  const reels = useSelector(selectFeedReels);
  const liked = useSelector(selectLikedById);
  const saved = useSelector(selectSavedById);
  const followStates = useSelector(selectFollowStates);
  const loading = useSelector((s) => s.reels.feed.status === "loading");
  const more = useSelector((s) => s.reels.feed.more);
  const lastFetched = useSelector((s) => s.reels.feed.lastFetchedAt);

  const fetching = useRef(false);

  // Flips true after the FIRST fetch resolves (success or failure).
  // Distinguishes "first load in flight" from "loaded and genuinely empty".
  const [hasAttempted, setHasAttempted] = useState(false);

  const fetchPage = useCallback(
    async (reset) => {
      if (fetching.current) return;
      fetching.current = true;
      try {
        await dispatch(fetchReelsFeed({ reset })).unwrap();
      } catch {}
      fetching.current = false;
      setHasAttempted(true);
    },
    [dispatch]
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