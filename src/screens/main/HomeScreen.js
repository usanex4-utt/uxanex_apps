import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { View, Text, Animated, PanResponder, useWindowDimensions, Alert } from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";

import { useAuth } from "../../context/AuthContext";

import ConnectionSkeleton from "../../components/home/ConnectionSkeleton";
import { writeHomeCache } from "../../services/homeCache";

import {
  fetchConnections,
  setConnectionCategory,
  setConnectionArchived,
  invalidateConnections,
  hideConnectionFromHome,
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
  const [picked, setPicked] = useState([]);

  useEffect(() => {
    navigation.setParams({ homeSelectedCount: picked.length });
  }, [navigation, picked.length]);

  useEffect(() => {
    const clearSelection = navigation.addListener("homeSelectionClear", () => setPicked([]));
    const deleteSelection = navigation.addListener("homeSelectionDelete", () => {
      if (!picked.length) return;
      Alert.alert(
        "Remove from Home?",
        "These conversations will be hidden from your Home list. Your connection and chat history will stay. A new message from that person will bring the card back.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => {
              picked.forEach((person) => {
                dispatch(hideConnectionFromHome({ userId: String(person.user_id) }));
              });
              const selectedIds = new Set(picked.map((person) => String(person.user_id)));
              writeHomeCache(user?.user_id, "connections", {
                list: all.map((person) => ({
                  ...person,
                  hidden_from_home: !!person.hidden_from_home || selectedIds.has(String(person.user_id)),
                })),
                fetchedAt: Date.now(),
              });
              setPicked([]);
            },
          },
        ],
      );
    });
    return () => {
      clearSelection();
      deleteSelection();
    };
  }, [navigation, picked, dispatch]);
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
    const connections = Array.isArray(all) ? all.filter((person) => !person.hidden_from_home) : [];
    // All shows only uncategorized connections. Family and Friends
    // are separate feeds; moving a card there removes it from All.
    const filtered =
      filter === "all"
        ? connections.filter((person) => !person.category && !person.is_archived && !person.archived)
        : filter === "unread"
          ? connections.filter((person) => (Number(person.unread_count) || 0) > 0)
          : filter === "archived"
            ? connections.filter((person) => !!(person.is_archived || person.archived))
            : connections.filter((person) => person.category === filter && !person.is_archived && !person.archived);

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
  }, [all, filter, reactionNotifications]);

  const title = FILTERS.find((item) => item.key === filter)?.label || "All Connected";

  const countOf = useCallback(
    (key) => {
      if (key === "all") return all.filter((person) => !person.hidden_from_home && !person.category && !person.is_archived && !person.archived).length;
      if (key === "unread") return all.filter((person) => !person.hidden_from_home && (Number(person.unread_count) || 0) > 0).length;
      if (key === "archived") return all.filter((person) => !person.hidden_from_home && !!(person.is_archived || person.archived)).length;

      return counts?.[key] ?? all.filter((person) => !person.hidden_from_home && person.category === key && !person.is_archived && !person.archived).length;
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
    async (people, category) => {
      if (!Array.isArray(people) || people.length === 0) return;
      setPicked([]);
      await Promise.all(
        people.map((person) =>
          dispatch(setConnectionCategory({ person, category })).unwrap().catch(() => null),
        ),
      );
    },
    [dispatch],
  );

  const setArchived = useCallback(
    async (people, archived) => {
      if (!Array.isArray(people) || people.length === 0) return false;

      const results = await Promise.allSettled(
        people.map((person) =>
          dispatch(setConnectionArchived({ person, archived })).unwrap(),
        ),
      );
      const succeeded = results.filter((result) => result.status === "fulfilled").length;
      const failed = results.length - succeeded;

      if (succeeded > 0) {
        await dispatch(fetchConnections({ reset: true })).unwrap().catch(() => null);
      }

      if (failed > 0) {
        const firstError = results.find((result) => result.status === "rejected")?.reason;
        const message =
          firstError?.response?.data?.detail ||
          firstError?.data?.detail ||
          firstError?.message ||
          "Archive request failed. Please try again.";
        Alert.alert(
          "Archive not completed",
          failed === results.length
            ? String(message)
            : `${succeeded} saved, ${failed} failed. ${String(message)}`,
        );
        if (succeeded > 0) setPicked([]);
        return false;
      }

      setPicked([]);
      Alert.alert(
        archived ? "Archived" : "Unarchived",
        succeeded === 1
          ? "1 conversation updated successfully."
          : `${succeeded} conversations updated successfully.`,
      );
      return true;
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
          {filter === "all" ? "No connections yet" : filter === "unread" ? "No unread chats" : filter === "archived" ? "No archived chats" : "Nobody here yet"}
        </Text>

        <Text className="text-muted text-[13px] text-center leading-5">
          {filter === "all"
            ? "Use Search to find people and send connection requests."
            : filter === "unread"
              ? "New messages will appear here until you read them."
              : filter === "archived"
                ? "Archived conversations will appear here."
                : "Long-press a connection to move it to All, Friend, or Family."}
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
        picked,
        setPicked,
        setCategory,
        setArchived,
        error,
        title,
        shown,
      }),
    [
      refreshing,
      navigation,
      filter,
      error,
      title,
      shown.length,
      picked,
      setPicked,
      setCategory,
      setArchived,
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
    onToggleArchive: setArchived,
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
