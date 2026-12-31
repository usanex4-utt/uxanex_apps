import { useCallback, useMemo, useRef, useState } from "react";

import { View, Text, Animated, PanResponder, useWindowDimensions } from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";

import { useAuth } from "../../context/AuthContext";

import ConnectionSkeleton from "../../components/home/ConnectionSkeleton";

import {
  fetchConnections,
  setConnectionCategory,
  invalidateConnections,
} from "../../store/slices/connectionsSlice";

import {
  selectAllConnections,
  selectConnectionCounts,
  selectConnectionsHasMore,
  selectConnectionsLoadingMore,
  selectUnreadCount,
} from "../../store/selectors";
import { FILTERS } from "./homeScreen/helpers";
import { renderHomeContent } from "./homeScreen/renderHomeContent";
import { renderListHeader } from "./homeScreen/renderListHeader";
import { useCameraVisible } from "./homeScreen/useCameraVisible";

// =====================================================
// HOME SCREEN
// =====================================================

export default function HomeScreen({ navigation }) {
  const dispatch = useDispatch();
  const unreadCount = useSelector(selectUnreadCount);
  const all = useSelector(selectAllConnections);
  const counts = useSelector(selectConnectionCounts);
  const hasMore = useSelector(selectConnectionsHasMore);
  const loadingMore = useSelector(selectConnectionsLoadingMore);
  const error = useSelector((state) => state.connections.error);
  const loading = useSelector((state) => state.connections.status === "loading");

  const { signOut, user } = useAuth();

  // Reactive screen size (updates on rotation / split-screen / foldables)
  const { width: winW, height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // ---------- Responsive values ----------
  const isNarrow = winW < 360;
  const isShort = winH < 700;
  const sheetPadH = isNarrow ? 16 : 22;
  const gridGap = 10;
  const cardWidth = Math.floor((winW - sheetPadH * 2 - gridGap) / 2);
  const cardMinHeight = isShort || isNarrow ? 80 : 91;
  const sheetTitleSize = isNarrow ? 21 : 25;
  const sheetBottomPad = Math.max(insets.bottom, 16) + 14;
  const sheetMaxHeight = winH * 0.9;

  const [filter, setFilter] = useState("all");
  const [menu, setMenu] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [create, setCreate] = useState(false);
  const [momentCreateOpen, setMomentCreateOpen] = useState(false);
  const momentSheetY = useRef(new Animated.Value(0)).current;
  const momentSheetPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        gesture.dy > 5 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy > 0) momentSheetY.setValue(gesture.dy);
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > 110 || gesture.vy > 1.1) {
          Animated.timing(momentSheetY, {
            toValue: 900,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            momentSheetY.setValue(0);
            setMomentCreateOpen(false);
          });
        } else {
          Animated.spring(momentSheetY, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 3,
          }).start();
        }
      },
    }),
  ).current;
  const [refreshing, setRefreshing] = useState(false);
  const [reactionNotifications, setReactionNotifications] = useState([]);
  const [picked, setPicked] = useState(null);
  const [selectedConnectionIds, setSelectedConnectionIds] = useState([]);
  const [bulkSelectionTarget, setBulkSelectionTarget] = useState(null);
  const bulkFamilySelection = bulkSelectionTarget === "family";
  const selectionMode = !!bulkSelectionTarget || selectedConnectionIds.length > 0;
  const {
    openReactionNotification,
    homeSwipeX,
    cameraSwipe,
    androidCameraSwipe,
    loadMore,
    toggleConnectionSelection,
    closeMomentSheet,
    openMomentVideoPicker,
    cameraVisible,
    cameraSwipeX,
    closeCamera,
    handleCameraBackMove,
    handleCameraBackEnd,
  } = useCameraVisible({
    winW,
    navigation,
    setSelectedConnectionIds,
    setMomentCreateOpen,
    momentSheetY,
    user,
    dispatch,
    setReactionNotifications,
    hasMore,
    loadingMore,
  });

  // ===================================================
  // FILTER
  // ===================================================

  const shown = useMemo(() => {
    const connections = Array.isArray(all) ? all : [];
    // Family-assigned cards appear only in the Family section.
    const filtered =
      bulkSelectionTarget === "all"
        ? connections
        : filter === "all"
          ? connections.filter((person) => person.category !== "family")
          : connections.filter((person) => person.category === filter);

    const toTimestamp = (value) => {
      if (!value) return 0;
      const stamp = new Date(value).getTime();
      return Number.isFinite(stamp) ? stamp : 0;
    };

    // Keep the newest reaction per person, but never let an older reaction
    // push a newer chat back down the Home list.
    const latestByPeer = new Map();
    reactionNotifications.forEach((notification) => {
      const peerKey = String(notification?.actor?.user_id || "");
      if (!peerKey) return;
      const current = latestByPeer.get(peerKey);
      const stamp = toTimestamp(notification.updated_at || notification.created_at);
      const currentStamp = current
        ? toTimestamp(current.updated_at || current.created_at)
        : -1;
      if (!current || stamp > currentStamp) latestByPeer.set(peerKey, notification);
    });

    return filtered
      .map((person, index) => {
        const reaction = latestByPeer.get(String(person?.user_id || ""));
        const messageAt = toTimestamp(person?.last_message_at);
        const reactionAt = reaction
          ? toTimestamp(reaction.updated_at || reaction.created_at)
          : -1;
        const connectionAt = toTimestamp(person?.connection_created_at);
        const activityAt = Math.max(messageAt, reactionAt, connectionAt);

        return {
          ...person,
          // Show the time of whichever activity is newer without changing
          // the stored message timestamp in Redux.
          last_message_at:
            reactionAt > messageAt
              ? reaction.updated_at || reaction.created_at
              : person?.last_message_at,
          _reactionAt: reactionAt,
          _reactionIsRead: reaction ? !!Number(reaction.is_read) : true,
          _reactionMessageId: reaction?.message_id,
          _reactionNotificationId: reaction?.id,
          _activityAt: activityAt,
          _originalIndex: index,
        };
      })
      .sort(
        (a, b) =>
          b._activityAt - a._activityAt ||
          (Number(b.unread_count) || 0) - (Number(a.unread_count) || 0) ||
          a._originalIndex - b._originalIndex,
      );
  }, [all, filter, reactionNotifications, bulkSelectionTarget]);

  const title = FILTERS.find((item) => item.key === filter)?.label || "All Connected";

  const startFamilySelection = useCallback(() => {
    setFilter("all");
    setSelectedConnectionIds([]);
    setBulkSelectionTarget("family");
  }, []);

  const cancelConnectionSelection = useCallback(() => {
    setSelectedConnectionIds([]);
    setBulkSelectionTarget(null);
  }, []);

  const moveSelectedToCategory = useCallback(async (category) => {
    const selected = all.filter((person) =>
      selectedConnectionIds.includes(String(person.user_id ?? person.id ?? ""))
    );
    if (!selected.length) return;
    try {
      await Promise.all(selected.map((person) =>
        dispatch(setConnectionCategory({ person, category })).unwrap()
      ));
      cancelConnectionSelection();
      setFilter(category || "all");
    } catch (error) {
      console.warn("Bulk category assignment failed:", error?.message);
    }
  }, [all, selectedConnectionIds, dispatch, cancelConnectionSelection]);

  const startAllSelection = useCallback(() => {
    setSelectedConnectionIds([]);
    setBulkSelectionTarget("all");
  }, []);

  const startAllSelection = useCallback(() => {
    setSelectedConnectionIds([]);
    setBulkSelectionTarget("all");
  }, []);

  const countOf = useCallback(
    (key) => {
      if (key === "all") return counts?.all ?? all.length;

      return counts?.[key] ?? all.filter((person) => person.category === key).length;
    },
    [counts, all],
  );

  // ===================================================
  // CREATE / CATEGORY / REFRESH
  // ===================================================

  const pick = useCallback(
    (type) => {
      setCreate(false);

      if (type === "reel") {
        navigation.navigate("ReelUpload");
      } else if (type === "post") {
        navigation.navigate("MomentCreate", {
          initialType: "image",
          publishAs: "post",
        });
      } else if (type === "moment") {
        navigation.navigate("MomentCreate", { initialType: "image" });
      } else if (type === "edit-profile") {
        navigation.navigate("Profile", { me: true, edit: Date.now() });
      }
    },
    [navigation],
  );

  const setCategory = useCallback(
    async (person, category) => {
      if (!person) return;

      setPicked(null);

      try {
        await dispatch(setConnectionCategory({ person, category })).unwrap();
      } catch (e) { }
    },
    [dispatch],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      dispatch(invalidateConnections());

      await dispatch(fetchConnections({ reset: true })).unwrap();
    } catch (e) {
    } finally {
      setRefreshing(false);
    }
  }, [dispatch]);

  // ===================================================
  // EMPTY COMPONENT  (circle removed — clean text only)
  // ===================================================

  const EmptyComponent = useMemo(
    () => (
      <View className="items-center pt-16 px-10">
        <Text className="text-ink text-[17px] font-bold mb-1.5">
          {filter === "all" ? "No connections yet" : "Nobody here yet"}
        </Text>

        <Text className="text-muted text-[13px] text-center leading-5">
          {filter === "all"
            ? "Use Search to find people and send connection requests."
            : "Long-press a connection to mark them as Friend or Family."}
        </Text>
      </View>
    ),
    [filter],
  );

  // ===================================================
  // HEADER
  // ===================================================

  const HeaderComponent = useMemo(
    () =>
      renderListHeader({
        refreshing,
        setMomentCreateOpen,
        filter,
        setFilter,
        countOf,
        error,
        title,
        shown,
        familySelectionMode: bulkFamilySelection,
        bulkSelectionMode: !!bulkSelectionTarget,
        selectedCount: selectedConnectionIds.length,
        onStartFamilySelection: startFamilySelection,
        onMoveSelectedToFamily: () => moveSelectedToCategory("family"),
        onStartAllSelection: startAllSelection,
        onMoveSelectedToAll: () => moveSelectedToCategory(null),
        onCancelSelection: cancelConnectionSelection,
      }),
    [
      refreshing,
      navigation,
      filter,
      error,
      title,
      shown.length,
      bulkFamilySelection,
      bulkSelectionTarget,
      selectedConnectionIds.length,
      startFamilySelection,
      moveSelectedToCategory,
      startAllSelection,
      cancelConnectionSelection,
      countOf,
      reactionNotifications,
      openReactionNotification,
    ],
  );

  // ===================================================
  // SKELETON LOADERS
  // ===================================================

  const InitialSkeleton = useMemo(
    () => (
      <View className="pt-2 pb-10">
        {[...Array(7)].map((_, i) => (
          <ConnectionSkeleton key={i} />
        ))}
      </View>
    ),
    [],
  );

  const FooterSkeleton = useMemo(() => {
    if (!loadingMore) return <View className="h-4" />;

    return (
      <View className="pt-2 pb-10">
        {[...Array(3)].map((_, i) => (
          <ConnectionSkeleton key={i} />
        ))}
      </View>
    );
  }, [loadingMore]);

  // ===================================================
  // RENDER
  // ===================================================

  return renderHomeContent({
    error,
    onRetry: onRefresh,
    homeSwipeX,
    cameraSwipe,
    androidCameraSwipe,
    isNarrow,
    setMenu,
    navigation,
    unreadCount,
    setCreate,
    loading,
    all,
    HeaderComponent,
    InitialSkeleton,
    shown,
    loadMore,
    FooterSkeleton,
    refreshing,
    onRefresh,
    user,
    selectedConnectionIds,
    selectionMode,
    toggleConnectionSelection,
    EmptyComponent,
    momentCreateOpen,
    momentSheetY,
    closeMomentSheet,
    sheetMaxHeight,
    sheetPadH,
    sheetBottomPad,
    momentSheetPan,
    sheetTitleSize,
    openMomentVideoPicker,
    cardWidth,
    cardMinHeight,
    gridGap,
    create,
    pick,
    picked,
    setPicked,
    setCategory,
    logoutConfirmOpen,
    setLogoutConfirmOpen,
    signOut,
    menu,
    filter,
    setFilter,
    cameraVisible,
    cameraSwipeX,
    closeCamera,
    handleCameraBackMove,
    handleCameraBackEnd,
  });
}
