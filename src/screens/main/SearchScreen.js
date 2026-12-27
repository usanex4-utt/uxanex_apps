import { useCallback, useEffect, useRef, useState } from "react";

import { useWindowDimensions, AppState } from "react-native";

import { useFocusEffect } from "@react-navigation/native";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

import { TILE_RATIO, GRID_COLS, status } from "./searchScreen/helpers";
import { renderSearch } from "./searchScreen/renderSearch";
import { useConnect } from "./searchScreen/useConnect";

/* =====================================================
   SEARCH SCREEN
===================================================== */

export default function SearchScreen({ navigation }) {
  const [q, setQ] = useState("");

  const [users, setUsers] = useState([]);

  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  const [info, setInfo] = useState("");
  const [viewer, setViewer] = useState(null);

  const timer = useRef(null);
  const searchIdRef = useRef(0);

  const [reels, setReels] = useState([]);
  const [reelsLoading, setReelsLoading] = useState(true);
  const [reelsRefreshing, setReelsRefreshing] = useState(false);

  const [visibleIds, setVisibleIds] = useState(() => new Set());

  const { width } = useWindowDimensions();

  const [gridWidth, setGridWidth] = useState(0);

  const measuredGridWidth = gridWidth || width;

  const tileSize = Math.floor(measuredGridWidth / GRID_COLS);

  const tileHeight = Math.floor(tileSize * TILE_RATIO);

  /* =====================================================
     GRID LAYOUT
  ===================================================== */

  const handleGridLayout = useCallback((event) => {
    const nextWidth = Math.floor(event.nativeEvent.layout.width);

    setGridWidth((current) => (current === nextWidth ? current : nextWidth));
  }, []);

  /* =====================================================
     REEL VISIBILITY
  ===================================================== */

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    const ids = new Set((viewableItems || []).map((v) => v.item?.id).filter(Boolean));

    setVisibleIds(ids);
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 40,
    minimumViewTime: 0,
  }).current;

  useFocusEffect(
    useCallback(() => {
      return () => {
        setVisibleIds(new Set());
      };
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        setVisibleIds(new Set());
      }
    });

    return () => sub.remove();
  }, []);

  /* =====================================================
     LOAD REELS
  ===================================================== */

  const loadReels = useCallback(async () => {
    try {
      const d = await api(`${EP.reelsFeed}?limit=30`);

      setReels(Array.isArray(d?.reels) ? d.reels : Array.isArray(d) ? d : []);
    } catch (e) {
    } finally {
      setReelsLoading(false);
      setReelsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReels();
  }, [loadReels]);

  const { connect, accept, cancel } = useConnect({
    setUsers,
    setInfo,
    setLoading,
    setSearching,
    searchIdRef,
    timer,
    q,
  });

  /* =====================================================
     OPEN PROFILE
  ===================================================== */

  const openProfile = (u) => {
    const s = status(u);

    if (s === "connected" || s === "self") {
      const userId = u.user_id || u.id;

      if (!userId) return;

      navigation.navigate("UserProfile", {
        userId,
      });
    } else {
      setInfo("Profiles are visible only to connected users. Send a request first.");
    }
  };

  /* =====================================================
     OPEN CHAT
  ===================================================== */

  const openChat = (u) => {
    const targetUserId = u?.user_id ?? u?.id;

    if (!targetUserId) return;

    navigation.navigate("Chat", {
      user: {
        ...u,
        user_id: String(targetUserId),
      },
      user_id: String(targetUserId),
    });
  };

  /* =====================================================
     OPEN REEL
  ===================================================== */

  const openReel = (reel) => {
    setVisibleIds(new Set());

    navigation.navigate("Tabs", {
      screen: "Reels",
      params: {
        reelId: reel.id,
        reel,
        _t: Date.now(),
      },
      merge: true,
    });
  };

  /* =====================================================
     SCREEN CONDITIONS
  ===================================================== */

  const showExplore = !q.trim();

  const showSkeletons = (searching || loading) && users.length === 0;

  const noResults = !searching && !loading && !!q.trim() && users.length === 0;

  const isError = !!info && info !== "No users found";

  /* =====================================================
     UI
  ===================================================== */

  return renderSearch({
    q,
    setQ,
    showExplore,
    reelsLoading,
    handleGridLayout,
    tileSize,
    tileHeight,
    reels,
    onViewableItemsChanged,
    viewabilityConfig,
    reelsRefreshing,
    setReelsRefreshing,
    loadReels,
    navigation,
    visibleIds,
    openReel,
    showSkeletons,
    noResults,
    isError,
    info,
    users,
    setViewer,
    openProfile,
    connect,
    accept,
    cancel,
    openChat,
    viewer,
  });
}
