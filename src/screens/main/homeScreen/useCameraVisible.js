import { useCallback, useRef, useState, useEffect, useMemo } from "react";
import { Animated, PanResponder, Alert, BackHandler, Platform } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "@react-navigation/native";
import { fetchConnections, hydrateConnections } from "../../../store/slices/connectionsSlice";
import { readHomeCache } from "../../../services/homeCache";
import { chatController } from "../../../store/controllers/chatController";
import { getChatSocket } from "../../../lib/socket/socketClient";
import { FAST_SPRING } from "./helpers";

export function useCameraVisible({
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
}) {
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

  // Home "+" button: same camera and same slide-in as the right swipe.
  const openCamera = useCallback(() => {
    cameraOpenRef.current = true;
    setCameraVisible(true);
    Animated.spring(cameraSwipeProgress, {
      toValue: cameraWidthRef.current,
      ...FAST_SPRING,
    }).start();
  }, [cameraSwipeProgress]);

  const handleCameraBackMove = useCallback(
    (dx) => {
      cameraSwipeProgress.setValue(Math.max(0, Math.min(cameraWidth, cameraWidth + dx)));
    },
    [cameraSwipeProgress, cameraWidth],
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
    [cameraSwipeProgress, cameraWidth],
  );

  const beginSwipe = useCallback(
    (dx) => {
      cameraSwipeProgress.stopAnimation();
      // Jo thoda move ho chuka hai wahi se start, koi jump nahi
      cameraSwipeProgress.setValue(Math.max(0, dx));
      if (!cameraOpenRef.current) {
        cameraOpenRef.current = true;
        setCameraVisible(true);
      }
    },
    [cameraSwipeProgress],
  );

  // Finger ke saath 1:1 follow
  const moveSwipe = useCallback(
    (dx) => {
      cameraSwipeProgress.setValue(Math.max(0, Math.min(cameraWidthRef.current, dx)));
    },
    [cameraSwipeProgress],
  );

  // velocity: points per millisecond (PanResponder unit)
  const endSwipe = useCallback(
    (dx, velocity) => {
      // Kam distance ya halka flick bhi enough hai
      const width = cameraWidthRef.current;
      const open = dx > width * 0.15 || velocity > 0.35;

      Animated.spring(cameraSwipeProgress, {
        toValue: open ? width : 0,
        ...FAST_SPRING,
        velocity,
      }).start(({ finished }) => {
        if (finished && !open) {
          cameraOpenRef.current = false;
          setCameraVisible(false);
        }
      });
    },
    [cameraSwipeProgress],
  );

  const cancelSwipe = useCallback(() => {
    Animated.timing(cameraSwipeProgress, {
      toValue: 0,
      duration: 120,
      useNativeDriver: true,
    }).start(() => {
      cameraOpenRef.current = false;
      setCameraVisible(false);
    });
  }, [cameraSwipeProgress]);

  // Web / iOS
  const cameraSwipe = useRef(
    PanResponder.create({
      // Left edge se 2px bhi right drag ho to turant capture
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        gesture.x0 <= 30 && gesture.dx > 2 && Math.abs(gesture.dx) > Math.abs(gesture.dy),

      // Tab pager ya koi aur gesture chheen na sake
      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: (_, gesture) => beginSwipe(gesture.dx),
      onPanResponderMove: (_, gesture) => moveSwipe(gesture.dx),
      onPanResponderRelease: (_, gesture) => endSwipe(gesture.dx, gesture.vx),
      onPanResponderTerminate: cancelSwipe,
    }),
  ).current;

  // Android: the screen edge belongs to the system back gesture and the native
  // tab pager steals JS touches, so a right swipe anywhere on Home is handled by
  // gesture-handler. It activates before the pager; left swipes still go to Reels.
  const androidCameraSwipe = useMemo(
    () =>
      Gesture.Pan()
        .enabled(Platform.OS === "android")
        .activeOffsetX(12)
        .failOffsetX(-10)
        .failOffsetY([-12, 12])
        .runOnJS(true)
        .onStart((event) => beginSwipe(event.translationX))
        .onUpdate((event) => moveSwipe(event.translationX))
        .onEnd((event, success) => {
          if (success) endSwipe(event.translationX, event.velocityX / 1000);
          else cancelSwipe();
        }),
    [beginSwipe, moveSwipe, endSwipe, cancelSwipe],
  );

  // Android back (button or edge swipe) closes the camera, not the app.
  useFocusEffect(
    useCallback(() => {
      if (!cameraVisible) return undefined;
      const back = BackHandler.addEventListener("hardwareBackPress", () => {
        closeCamera();
        return true;
      });
      return () => back.remove();
    }, [cameraVisible, closeCamera]),
  );

  const toggleConnectionSelection = useCallback((item) => {
    const id = String(item?.user_id ?? item?.id ?? "");
    if (!id) return;
    setSelectedConnectionIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }, []);

  const closeMomentSheet = useCallback(() => {
    setMomentCreateOpen(false);
    momentSheetY.setValue(0);
  }, [momentSheetY]);

  const openMomentVideoPicker = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission needed", "Allow gallery access to select a video.");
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
      Alert.alert("Video selection failed", error.message || "Please try again.");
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
            }),
          );
        }
      }

      await dispatch(fetchConnections({ reset: false })).unwrap();
    } catch (e) {}
  }, [dispatch, user?.user_id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    const socket = getChatSocket();
    const handleReactionNotification = (item) => {
      if (!item?.id) return;
      setReactionNotifications((current) =>
        [item, ...current.filter((entry) => String(entry.id) !== String(item.id))].slice(0, 30),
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
    }, []),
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
    [navigation],
  );

  // ===================================================
  // LOAD MORE
  // ===================================================

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return;

    dispatch(fetchConnections({}))
      .unwrap()
      .catch((e) => {});
  }, [dispatch, hasMore, loadingMore]);

  return {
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
    openCamera,
    handleCameraBackMove,
    handleCameraBackEnd,
  };
}
