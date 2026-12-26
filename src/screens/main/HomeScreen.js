import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";

import {
  View,
  Text,
  Image,
  Pressable,
  FlatList,
  RefreshControl,
  ScrollView,
  Modal,
  Animated,
  PanResponder,
  Alert,
  useWindowDimensions,
} from "react-native";

import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";

import { useAuth } from "../../context/AuthContext";

import CreateSheet from "../../components/CreateSheet";
import { Avatar } from "../../components/ui";
import HomeDrawer from "../../components/home/HomeDrawer";
import ConnectionRow from "../../components/home/ConnectionRow";
import ConnectionSkeleton from "../../components/home/ConnectionSkeleton";
import MomentStrip from "../../components/moments/MomentStrip";
import CameraScreen from "./CameraScreen";

import {
  fetchConnections,
  setConnectionCategory,
  invalidateConnections,
  hydrateConnections,
} from "../../store/slices/connectionsSlice";

import { readHomeCache } from "../../services/homeCache";
import { chatController } from "../../store/controllers/chatController";
import { getChatSocket } from "../../lib/socket/socketClient";

import {
  selectAllConnections,
  selectConnectionCounts,
  selectConnectionsHasMore,
  selectConnectionsLoadingMore,
  selectUnreadCount,
} from "../../store/selectors";

// =====================================================
// FILTER CONFIGURATION
// =====================================================

const FILTERS = [
  { key: "all", label: "All Connected", chip: "All", icon: "people-outline" },
  { key: "family", label: "Family", chip: "Family", icon: "heart-outline" },
  { key: "friend", label: "Friends", chip: "Friends", icon: "person-outline" },
];

const CATEGORY_OPTIONS = [
  ["friend", "Mark as Friend", "person-outline"],
  ["family", "Mark as Family", "heart-outline"],
  [null, "Remove category", "close-circle-outline"],
];

// Moment types shown in the "Create Moment" sheet
const MOMENT_OPTIONS = [
  { type: "text", icon: "text-outline", label: "Text", subtitle: "Your thoughts", color: "#A78BFA", bg: "#30264A" },
  { type: "image", icon: "image-outline", label: "Photo", subtitle: "Capture life", color: "#F472B6", bg: "#48283F" },
  { type: "video", icon: "videocam-outline", label: "Video", subtitle: "Moving stories", color: "#60A5FA", bg: "#243A55" },
  { type: "gif", icon: "film-outline", label: "GIF", subtitle: "Express yourself", color: "#34D399", bg: "#20483F" },
  { type: "countdown", icon: "timer-outline", label: "Countdown", subtitle: "Something exciting", color: "#FBBF24", bg: "#493D24" },
  { type: "emoji_slider", icon: "happy-outline", label: "Emoji", subtitle: "Show your mood", color: "#FB923C", bg: "#493126" },
];

const PAGE_FETCH_THRESHOLD = 0.5;
const MAX_LETTERS = 12;

// 12 letters se lamba ho to ".." lagao
const shortName = (value, max = MAX_LETTERS) => {
  const clean = String(value ?? "").trim();
  const letters = Array.from(clean);
  if (letters.length <= max) return clean;
  return `${letters.slice(0, max).join("").trimEnd()}..`;
};

// Fast, no-bounce spring used everywhere for camera open/close
const FAST_SPRING = {
  useNativeDriver: true,
  damping: 26,
  stiffness: 320,
  mass: 0.7,
  overshootClamping: true,
};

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
  const loading = useSelector(
    (state) => state.connections.status === "loading"
  );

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
    })
  ).current;
  const [refreshing, setRefreshing] = useState(false);
  const [reactionNotifications, setReactionNotifications] = useState([]);
  const [picked, setPicked] = useState(null);
  const [selectedConnectionIds, setSelectedConnectionIds] = useState([]);
  const selectionMode = selectedConnectionIds.length > 0;
  const [cameraVisible, setCameraVisible] = useState(false);

  // PanResponder ek hi baar banta hai, isliye width ref mein rakhi hai
  const cameraWidth = winW;
  const cameraWidthRef = useRef(winW);
  cameraWidthRef.current = winW;

  // Camera open state in a ref too, so gestures never wait on a state update
  const cameraOpenRef = useRef(false);

  useEffect(() => {
    navigation.setParams({ cameraOpen: cameraVisible });
    // Prevent the tab pager from switching to Reels while Camera is open.
    // CameraScreen owns the horizontal swipe and returns to the underlying Home screen.
    navigation.setOptions({ swipeEnabled: !cameraVisible });
    return () => {
      navigation.setParams({ cameraOpen: false });
      navigation.setOptions({ swipeEnabled: true });
    };
  }, [cameraVisible, navigation]);

  // One shared progress value keeps Home and Camera perfectly synchronized.
  const cameraSwipeProgress = useRef(new Animated.Value(0)).current;
  const homeSwipeX = cameraSwipeProgress;
  const cameraSwipeX = cameraSwipeProgress.interpolate({
    inputRange: [0, cameraWidth],
    outputRange: [-cameraWidth, 0],
    extrapolate: "clamp",
  });

  // Rotation / fold par open camera ko sahi jagah rakho
  useEffect(() => {
    if (cameraOpenRef.current) cameraSwipeProgress.setValue(winW);
  }, [winW, cameraSwipeProgress]);

  const closeCamera = useCallback(() => {
    Animated.spring(cameraSwipeProgress, {
      toValue: 0,
      ...FAST_SPRING,
    }).start(() => {
      cameraOpenRef.current = false;
      setCameraVisible(false);
    });
  }, [cameraSwipeProgress]);

  const handleCameraBackMove = useCallback(
    (dx) => {
      cameraSwipeProgress.setValue(
        Math.max(0, Math.min(cameraWidth, cameraWidth + dx))
      );
    },
    [cameraSwipeProgress, cameraWidth]
  );

  const handleCameraBackEnd = useCallback(
    (shouldClose) => {
      Animated.spring(cameraSwipeProgress, {
        toValue: shouldClose ? 0 : cameraWidth,
        ...FAST_SPRING,
      }).start(({ finished }) => {
        if (finished && shouldClose) {
          cameraOpenRef.current = false;
          setCameraVisible(false);
        }
      });
    },
    [cameraSwipeProgress, cameraWidth]
  );

  const cameraSwipe = useRef(
    PanResponder.create({
      // Left edge se 2px bhi right drag ho to turant capture
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        gesture.x0 <= 30 &&
        gesture.dx > 2 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy),

      // Tab pager ya koi aur gesture chheen na sake
      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: (_, gesture) => {
        cameraSwipeProgress.stopAnimation();
        // Jo thoda move ho chuka hai wahi se start, koi jump nahi
        cameraSwipeProgress.setValue(Math.max(0, gesture.dx));
        if (!cameraOpenRef.current) {
          cameraOpenRef.current = true;
          setCameraVisible(true);
        }
      },

      // Finger ke saath 1:1 follow
      onPanResponderMove: (_, gesture) => {
        cameraSwipeProgress.setValue(
          Math.max(0, Math.min(cameraWidthRef.current, gesture.dx))
        );
      },

      onPanResponderRelease: (_, gesture) => {
        // Kam distance ya halka flick bhi enough hai
        const width = cameraWidthRef.current;
        const open = gesture.dx > width * 0.15 || gesture.vx > 0.35;

        Animated.spring(cameraSwipeProgress, {
          toValue: open ? width : 0,
          ...FAST_SPRING,
          velocity: gesture.vx,
        }).start(({ finished }) => {
          if (finished && !open) {
            cameraOpenRef.current = false;
            setCameraVisible(false);
          }
        });
      },

      onPanResponderTerminate: () => {
        Animated.timing(cameraSwipeProgress, {
          toValue: 0,
          duration: 120,
          useNativeDriver: true,
        }).start(() => {
          cameraOpenRef.current = false;
          setCameraVisible(false);
        });
      },
    })
  ).current;

  const toggleConnectionSelection = useCallback((item) => {
    const id = String(item?.user_id ?? item?.id ?? "");
    if (!id) return;
    setSelectedConnectionIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id]
    );
  }, []);

  const closeMomentSheet = useCallback(() => {
    setMomentCreateOpen(false);
    momentSheetY.setValue(0);
  }, [momentSheetY]);

  const openMomentVideoPicker = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Permission needed",
          "Allow gallery access to select a video."
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.[0]) return;
      closeMomentSheet();
      navigation.navigate("MomentCreate", {
        initialType: "video",
        selectedAsset: result.assets[0],
      });
    } catch (error) {
      Alert.alert(
        "Video selection failed",
        error.message || "Please try again."
      );
    }
  };

  // ===================================================
  // LOAD FIRST PAGE
  // ===================================================

  const load = useCallback(async () => {
    try {
      if (user?.user_id) {
        const cached = await readHomeCache(user.user_id, "connections");

        if (cached && Array.isArray(cached.list)) {
          dispatch(
            hydrateConnections({
              list: cached.list,
              fetchedAt: cached.fetchedAt,
            })
          );
        }
      }

      await dispatch(fetchConnections({ reset: false })).unwrap();
    } catch (e) {
      console.log("Home connections error:", e?.message || e);
    }
  }, [dispatch, user?.user_id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    const socket = getChatSocket();
    const handleReactionNotification = (item) => {
      if (!item?.id) return;
      setReactionNotifications((current) =>
        [
          item,
          ...current.filter((entry) => String(entry.id) !== String(item.id)),
        ].slice(0, 30)
      );
    };
    const loadPending = () => {
      chatController.loadReactionNotifications().then((items) => {
        setReactionNotifications(items);
      });
    };
    socket.on("chat:reaction:notification", handleReactionNotification);
    socket.on("connect", loadPending);
    if (socket.connected) loadPending();
    return () => {
      socket.off("chat:reaction:notification", handleReactionNotification);
      socket.off("connect", loadPending);
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      chatController.loadReactionNotifications().then((items) => {
        if (active) setReactionNotifications(items);
      });
      return () => {
        active = false;
      };
    }, [])
  );

  const openReactionNotification = useCallback(
    (item) => {
      if (!item?.actor?.id || !item?.message_id) return;
      navigation.navigate("Chat", {
        user: item.actor,
        user_id: String(item.actor.user_id || ""),
        targetMessageId: String(item.message_id),
        reactionNotificationId: item.id,
      });
    },
    [navigation]
  );

  // ===================================================
  // LOAD MORE
  // ===================================================

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return;

    dispatch(fetchConnections({}))
      .unwrap()
      .catch((e) => console.log("Load more failed:", e?.message || e));
  }, [dispatch, hasMore, loadingMore]);

  // ===================================================
  // FILTER
  // ===================================================

  const shown = useMemo(() => {
    const connections = Array.isArray(all) ? all : [];
    const filtered =
      filter === "all"
        ? connections
        : connections.filter((person) => person.category === filter);

    // A reaction moves that existing connection row to the top.
    // Keep the normal ConnectionRow design; only its activity time changes.
    const latestByPeer = new Map();
    reactionNotifications.forEach((notification) => {
      const peerKey = String(notification?.actor?.user_id || "");
      if (!peerKey) return;
      const current = latestByPeer.get(peerKey);
      const stamp = new Date(
        notification.updated_at || notification.created_at || 0
      ).getTime();
      const currentStamp = current
        ? new Date(current.updated_at || current.created_at || 0).getTime()
        : -1;
      if (!current || stamp > currentStamp)
        latestByPeer.set(peerKey, notification);
    });

    return filtered
      .map((person, index) => {
        const key = String(person?.user_id || "");
        const reaction = latestByPeer.get(key);
        return reaction
          ? {
              ...person,
              last_message_at: reaction.updated_at || reaction.created_at,
              _reactionAt: new Date(
                reaction.updated_at || reaction.created_at || 0
              ).getTime(),
              _reactionIsRead: !!Number(reaction.is_read),
              _reactionMessageId: reaction.message_id,
              _reactionNotificationId: reaction.id,
              _originalIndex: index,
            }
          : { ...person, _reactionAt: -1, _originalIndex: index };
      })
      .sort(
        (a, b) =>
          b._reactionAt - a._reactionAt ||
          a._originalIndex - b._originalIndex
      );
  }, [all, filter, reactionNotifications]);

  const title =
    FILTERS.find((item) => item.key === filter)?.label || "All Connected";

  const countOf = useCallback(
    (key) => {
      if (key === "all") return counts?.all ?? all.length;

      return (
        counts?.[key] ??
        all.filter((person) => person.category === key).length
      );
    },
    [counts, all]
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
    [navigation]
  );

  const setCategory = useCallback(
    async (person, category) => {
      if (!person) return;

      setPicked(null);

      try {
        await dispatch(setConnectionCategory({ person, category })).unwrap();
      } catch (e) {
        console.log("Category update failed:", e?.message || e);
      }
    },
    [dispatch]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      dispatch(invalidateConnections());

      await dispatch(fetchConnections({ reset: true })).unwrap();
    } catch (e) {
      console.log("Refresh error:", e?.message || e);
    } finally {
      setRefreshing(false);
    }
  }, [dispatch]);

  // ===================================================
  // EMPTY COMPONENT
  // ===================================================

  const EmptyComponent = useMemo(
    () => (
      <View className="items-center pt-16 px-10">
        <View className="w-20 h-20 rounded-full bg-white/5 border border-white/10 items-center justify-center mb-5">
          <Ionicons
            name={filter === "all" ? "people-outline" : "heart-outline"}
            size={34}
            color="#8f9bb0"
          />
        </View>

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
    [filter]
  );

  // ===================================================
  // HEADER
  // ===================================================

  const HeaderComponent = useMemo(
    () => (
      <View className="pt-1">
        <MomentStrip
          refreshKey={refreshing}
          onCreate={() => setMomentCreateOpen(true)}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="px-4 gap-2.5 py-2 mt-1"
        >
          {FILTERS.map((item) => {
            const active = filter === item.key;

            return (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                className={`flex-row items-center h-10 pl-3.5 pr-3 rounded-full border active:opacity-80 ${
                  active
                    ? "bg-brand border-brand"
                    : "bg-white/5 border-white/10"
                }`}
              >
                <Ionicons
                  name={item.icon}
                  size={16}
                  color={active ? "#fff" : "#8f9bb0"}
                />

                <Text
                  className={`ml-2 text-[13px] ${
                    active
                      ? "text-white font-bold"
                      : "text-[#9aa7bb] font-medium"
                  }`}
                >
                  {item.chip}
                </Text>

                <View
                  className={`ml-2 min-w-[20px] h-5 px-1.5 rounded-full items-center justify-center ${
                    active ? "bg-white/25" : "bg-white/10"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      active ? "text-white" : "text-[#9aa7bb]"
                    }`}
                  >
                    {countOf(item.key)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {error ? (
          <View className="flex-row items-center mx-4 mt-3 px-3.5 py-2.5 rounded-2xl bg-danger/10 border border-danger/20">
            <Ionicons name="alert-circle-outline" size={16} color="#ff6b6b" />

            <Text className="text-danger text-xs ml-2 flex-1">
              {typeof error === "string"
                ? error
                : "Could not load connections"}
            </Text>
          </View>
        ) : null}

        <View className="flex-row justify-between items-end px-5 mt-5 mb-3">
          <View className="flex-1 mr-3">
            <Text className="text-ink text-[20px] font-extrabold tracking-tight">
              {title}
            </Text>

            <Text className="text-muted text-[12px] mt-0.5">
              Press and hold a person to organize
            </Text>
          </View>

          <View className="px-3 h-7 rounded-full bg-brand/15 border border-brand/30 items-center justify-center">
            <Text className="text-brand text-xs font-bold">
              {shown.length}
            </Text>
          </View>
        </View>
      </View>
    ),
    [refreshing, navigation, filter, error, title, shown.length, countOf, reactionNotifications, openReactionNotification]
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
    []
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

  return (
    <View style={{ flex: 1, overflow: "hidden", backgroundColor: "#05070b" }}>
      <Animated.View
        style={{ flex: 1, transform: [{ translateX: homeSwipeX }] }}
        {...cameraSwipe.panHandlers}
      >
        <SafeAreaView className="flex-1 bg-bg" edges={["top"]}>
          {/* TOP NAVIGATION */}

          <View
            className={`h-16 flex-row items-center justify-between ${
              isNarrow ? "px-3" : "px-4"
            }`}
          >
            <Pressable
              onPress={() => setMenu(true)}
              className="w-10 h-10 items-center justify-center active:opacity-70"
            >
              <View
                style={{
                  width: 22,
                  height: 18,
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                }}
              >
                {[22, 16, 11].map((lineWidth) => (
                  <View
                    key={lineWidth}
                    style={{
                      width: lineWidth,
                      height: 2,
                      borderRadius: 2,
                      backgroundColor: "#fff",
                    }}
                  />
                ))}
              </View>
            </Pressable>

            <Text
              maxFontSizeMultiplier={1.2}
              style={{
                marginLeft: isNarrow ? 24 : 32,
                fontSize: isNarrow ? 19 : 22,
                fontWeight: "800",
                letterSpacing: -0.5,
              }}
            >
              <Text className="text-brand">UTA</Text>
              <Text className="text-white">NEXA</Text>
            </Text>

            <View className="flex-row items-center gap-2">
              {/* NOTIFICATION BELL */}
              <Pressable
                onPress={() => navigation.navigate("Notifications")}
                className="w-10 h-10 rounded-full bg-white/5 border border-white/10 items-center justify-center active:opacity-70"
              >
                <Ionicons
                  name="notifications-outline"
                  size={22}
                  color="#FFFFFF"
                />

                {unreadCount > 0 ? (
                  <View
                    style={{
                      position: "absolute",
                      top: -3,
                      right: -3,
                      minWidth: 18,
                      height: 18,
                      borderRadius: 10,
                      backgroundColor: "#EF4444",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingHorizontal: 4,
                      borderWidth: 1.5,
                      borderColor: "#05070b",
                    }}
                  >
                    <Text
                      allowFontScaling={false}
                      style={{
                        color: "#FFFFFF",
                        fontSize: 10,
                        fontWeight: "800",
                      }}
                    >
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>

              {/* CREATE BUTTON */}
              <Pressable
                onPress={() => setCreate(true)}
                className="w-10 h-10 rounded-full bg-brand items-center justify-center active:opacity-80"
              >
                <Ionicons name="add" size={24} color="#fff" />
              </Pressable>
            </View>
          </View>

          {/* CONNECTION LIST */}

          {loading && all.length === 0 ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerClassName="pb-28"
            >
              {HeaderComponent}
              {InitialSkeleton}
            </ScrollView>
          ) : (
            <FlatList
              data={shown}
              keyExtractor={(item, index) =>
                String(item.user_id ?? item.id ?? index)
              }
              showsVerticalScrollIndicator={false}
              contentContainerClassName="pb-28"
              initialNumToRender={12}
              maxToRenderPerBatch={10}
              updateCellsBatchingPeriod={50}
              windowSize={9}
              removeClippedSubviews={true}
              onEndReached={loadMore}
              onEndReachedThreshold={PAGE_FETCH_THRESHOLD}
              ListFooterComponent={FooterSkeleton}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  tintColor="#247cff"
                  onRefresh={onRefresh}
                />
              }
              ListHeaderComponent={HeaderComponent}
              renderItem={({ item }) => (
                <ConnectionRow
                  item={item}
                  user={user}
                  navigation={navigation}
                  isSelected={selectedConnectionIds.includes(
                    String(item.user_id ?? item.id ?? "")
                  )}
                  selectionMode={selectionMode}
                  onLongPress={() => toggleConnectionSelection(item)}
                  onPressSelect={() => toggleConnectionSelection(item)}
                />
              )}
              ListEmptyComponent={EmptyComponent}
            />
          )}

          {/* NEXA AI BUTTON */}

          <View
            className="absolute right-4"
            style={{ bottom: 35, zIndex: 50 }}
          >
            {/* Subtle outer glow */}
            <View
              className="absolute rounded-full"
              style={{
                top: -3,
                bottom: -3,
                left: -3,
                right: -3,
                backgroundColor: "rgba(139,92,246,0.16)",
              }}
            />

            <Pressable
              onPress={() => navigation.navigate("Nexa")}
              className="flex-row items-center justify-center rounded-full"
              style={{
                height: 44,
                paddingLeft: 8,
                paddingRight: 14,
                backgroundColor: "#09090B",
                borderWidth: 1,
                borderColor: "rgba(167,139,250,0.65)",
                elevation: 8,
                shadowColor: "#8B5CF6",
                shadowOpacity: 0.35,
                shadowRadius: 9,
                shadowOffset: { width: 0, height: 3 },
              }}
            >
              <Image
                source={require("../../../assets/loading.gif")}
                style={{ width: 29, height: 29, marginRight: 6 }}
                resizeMode="contain"
              />

              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  color: "#EDE9FE",
                  fontSize: 12,
                  fontWeight: "800",
                  letterSpacing: 0.3,
                }}
              >
                AI Assist
              </Text>

              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: "#A78BFA",
                  marginLeft: 7,
                }}
              />
            </Pressable>
          </View>

          {/* MOMENT CREATE OPTIONS (responsive bottom sheet) */}

          <Modal
            visible={momentCreateOpen}
            transparent
            animationType="fade"
            statusBarTranslucent
            onShow={() => momentSheetY.setValue(0)}
            onRequestClose={closeMomentSheet}
          >
            <View
              className="flex-1 justify-end"
              style={{ backgroundColor: "rgba(0,0,0,0.72)" }}
            >
              <Pressable
                onPress={closeMomentSheet}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                }}
              />

              <Animated.View
                style={{
                  maxHeight: sheetMaxHeight,
                  width: "100%",
                  backgroundColor: "#17191F",
                  borderTopLeftRadius: 30,
                  borderTopRightRadius: 30,
                  paddingTop: 12,
                  paddingHorizontal: sheetPadH,
                  paddingBottom: sheetBottomPad,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                  transform: [{ translateY: momentSheetY }],
                }}
              >
                {/* Drag Handle + Header */}
                <View
                  {...momentSheetPan.panHandlers}
                  className="items-center pb-4"
                >
                  <View
                    className="w-11 h-1.5 rounded-full mb-4"
                    style={{ backgroundColor: "#555B68" }}
                  />

                  <View className="flex-row items-center justify-between w-full">
                    <View style={{ flex: 1, paddingRight: 12 }}>
                      <Text
                        className="text-white font-bold"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={{
                          fontSize: sheetTitleSize,
                          letterSpacing: -0.7,
                        }}
                      >
                        Create Moment
                      </Text>
                      <Text
                        className="text-[13px] mt-1"
                        numberOfLines={1}
                        style={{ color: "#9298A5" }}
                      >
                        Share a little piece of your world.
                      </Text>
                    </View>

                    <Pressable
                      onPress={closeMomentSheet}
                      className="w-10 h-10 rounded-full items-center justify-center"
                      style={{ backgroundColor: "#252832" }}
                    >
                      <Ionicons name="close" size={21} color="#FFFFFF" />
                    </Pressable>
                  </View>
                </View>

                {/* Scrollable content so small screens never clip */}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                  overScrollMode="never"
                >
                  <Text
                    className="text-[11px] font-bold mb-3"
                    style={{ color: "#777F90", letterSpacing: 1.5 }}
                  >
                    CHOOSE YOUR MOMENT
                  </Text>

                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                    }}
                  >
                    {MOMENT_OPTIONS.map((item) => (
                      <Pressable
                        key={item.type}
                        onPress={() => {
                          if (item.type === "video") {
                            openMomentVideoPicker();
                            return;
                          }

                          closeMomentSheet();

                          navigation.navigate("MomentCreate", {
                            initialType: item.type,
                          });
                        }}
                        className="rounded-2xl active:opacity-80"
                        style={{
                          width: cardWidth,
                          minHeight: cardMinHeight,
                          padding: isNarrow ? 10 : 12,
                          marginBottom: gridGap,
                          backgroundColor: "#20232C",
                          borderWidth: 1,
                          borderColor: "#303440",
                        }}
                      >
                        <View
                          className="rounded-xl items-center justify-center"
                          style={{
                            width: isNarrow ? 36 : 40,
                            height: isNarrow ? 36 : 40,
                            backgroundColor: item.bg,
                          }}
                        >
                          <Ionicons
                            name={item.icon}
                            size={isNarrow ? 20 : 22}
                            color={item.color}
                          />
                        </View>

                        <Text
                          className="text-white font-bold mt-2"
                          numberOfLines={1}
                          style={{ fontSize: isNarrow ? 13 : 14 }}
                        >
                          {item.label}
                        </Text>

                        <Text
                          className="mt-0.5"
                          numberOfLines={1}
                          style={{
                            color: "#9298A5",
                            fontSize: isNarrow ? 9.5 : 10,
                          }}
                        >
                          {item.subtitle}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <View
                    className="flex-row items-center justify-center mt-1 pt-3"
                    style={{ borderTopWidth: 1, borderTopColor: "#292D37" }}
                  >
                    <Ionicons name="sparkles" size={14} color="#A78BFA" />
                    <Text
                      className="text-[11px] ml-2"
                      style={{ color: "#9298A5" }}
                    >
                      Every moment deserves to be shared.
                    </Text>
                  </View>
                </ScrollView>
              </Animated.View>
            </View>
          </Modal>

          {/* CREATE SHEET */}

          <CreateSheet
            visible={create}
            onClose={() => setCreate(false)}
            onPick={pick}
          />

          {/* CATEGORY MODAL */}

          <Modal
            visible={!!picked}
            transparent
            animationType="fade"
            onRequestClose={() => setPicked(null)}
          >
            <Pressable
              className="flex-1 bg-black/65 justify-center px-7"
              onPress={() => setPicked(null)}
            >
              <Pressable
                className="bg-[#0b1424] border border-white/10 rounded-[28px] p-5"
                onPress={() => {}}
              >
                <View className="items-center mb-4">
                  <Avatar
                    uri={picked?.profile_photo}
                    name={picked?.name || picked?.username}
                    size={56}
                  />

                  <Text
                    className="text-white text-[17px] font-bold mt-2"
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.3}
                  >
                    {shortName(picked?.name || picked?.username)}
                  </Text>

                  <Text className="text-muted text-[12px] mt-0.5">
                    Organize this connection
                  </Text>
                </View>

                {CATEGORY_OPTIONS.map(([key, label, icon]) => {
                  const active = picked?.category === key;
                  const remove = key === null;

                  return (
                    <Pressable
                      key={String(key)}
                      onPress={() => setCategory(picked, key)}
                      className={`py-3 flex-row items-center px-3 rounded-2xl mb-1.5 active:opacity-70 ${
                        active
                          ? "bg-[#102f4b] border border-brand/40"
                          : "bg-white/4"
                      }`}
                    >
                      <Ionicons
                        name={icon}
                        size={19}
                        color={
                          remove ? "#ff6b6b" : active ? "#6aa8ff" : "#bec8d5"
                        }
                      />

                      <Text
                        className={`flex-1 ml-3 text-[14px] font-medium ${
                          remove ? "text-danger" : "text-ink"
                        }`}
                      >
                        {label}
                      </Text>

                      {active ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color="#4d94ff"
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </Pressable>
            </Pressable>
          </Modal>

          {/* LOGOUT CONFIRM */}

          <Modal
            visible={logoutConfirmOpen}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => setLogoutConfirmOpen(false)}
          >
            <Pressable
              className="flex-1 items-center justify-center px-7"
              style={{ backgroundColor: "rgba(0,0,0,0.78)" }}
              onPress={() => setLogoutConfirmOpen(false)}
            >
              <Pressable
                onPress={() => {}}
                className="w-full rounded-[26px] p-5"
                style={{
                  backgroundColor: "#1A1E21",
                  borderWidth: 1,
                  borderColor: "#596168",
                }}
              >
                <Text className="text-white text-[20px] font-bold">
                  Logout Account?
                </Text>
                <Text className="text-[#C5CDD2] text-[14px] mt-3 leading-5">
                  Are you sure you want to logout from UtaNexa?
                </Text>
                <View className="flex-row mt-6" style={{ gap: 10 }}>
                  <Pressable
                    onPress={() => setLogoutConfirmOpen(false)}
                    className="flex-1 items-center justify-center rounded-xl py-3.5"
                    style={{ backgroundColor: "#343D42" }}
                  >
                    <Text className="text-white font-semibold">Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setLogoutConfirmOpen(false);
                      signOut();
                    }}
                    className="flex-1 items-center justify-center rounded-xl py-3.5"
                    style={{ backgroundColor: "#FFFFFF" }}
                  >
                    <Text className="text-[#111619] font-bold">Logout</Text>
                  </Pressable>
                </View>
              </Pressable>
            </Pressable>
          </Modal>

          {/* HOME DRAWER */}

          <HomeDrawer
            visible={menu}
            onClose={() => setMenu(false)}
            user={user}
            filter={filter}
            setFilter={setFilter}
            FILTERS={FILTERS}
            navigation={navigation}
            onSignOut={signOut}
            onRequestLogoutConfirm={() => setLogoutConfirmOpen(true)}
          />
        </SafeAreaView>
      </Animated.View>

      {/* CAMERA — hamesha mounted, sirf translateX se chhupa/dikhta hai.
          Isse swipe pe camera init ka lag nahi aata. */}
      <Animated.View
        pointerEvents={cameraVisible ? "auto" : "none"}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 1000,
          elevation: 1000,
          transform: [{ translateX: cameraSwipeX }],
        }}
      >
        <CameraScreen
          navigation={navigation}
          isActive={cameraVisible}
          onClose={closeCamera}
          onBackSwipeMove={handleCameraBackMove}
          onBackSwipeEnd={handleCameraBackEnd}
        />
      </Animated.View>
    </View>
  );
}