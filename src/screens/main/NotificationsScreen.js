import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "../../context/AuthContext";
import { useFocusEffect } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";

import { normType, normSenderId } from "../../components/notifications/notificationUtils";

import {
  fetchNotifications,
  respondToRequest,
  markNotificationRead,
} from "../../store/slices/notificationsSlice";

import {
  selectRequests,
  selectActivity,
  selectBusyIds,
  selectUnreadCount,
} from "../../store/selectors";

import { fetchConnections } from "../../store/slices/connectionsSlice";
import { markReadOptimistic } from "../../store/slices/notificationsSlice";
import { renderNotifications } from "./notificationsScreen/renderNotifications";

// ============================================================
// Notifications Screen
// ============================================================

export default function NotificationsScreen({ navigation }) {
  const dispatch = useDispatch();
  const { user } = useAuth();

  // Redux selectors
  const requests = useSelector(selectRequests);
  const others = useSelector(selectActivity);
  const busyIds = useSelector(selectBusyIds);
  const unreadCount = useSelector(selectUnreadCount);

  // Local states
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState("");
  const [firstLoadDone, setFirstLoadDone] = useState(false);
  const [search, setSearch] = useState("");
  const [activityRange, setActivityRange] = useState("7d");
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);

  const toastTimer = useRef(null);
  const mountedRef = useRef(true);

  // ==========================================================
  // Toast
  // ==========================================================

  const flash = useCallback((message) => {
    if (!message || !mountedRef.current) return;

    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }

    setToast(String(message));

    toastTimer.current = setTimeout(() => {
      if (mountedRef.current) {
        setToast("");
      }

      toastTimer.current = null;
    }, 2200);
  }, []);

  // ==========================================================
  // Cleanup
  // ==========================================================

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
        toastTimer.current = null;
      }
    };
  }, []);

  // ==========================================================
  // Fetch Notifications
  // ==========================================================

  const load = useCallback(async () => {
    try {
      await dispatch(fetchNotifications()).unwrap();
    } catch (error) {
      flash(
        error?.message ||
          (typeof error === "string" ? error : null) ||
          "Failed to load notifications",
      );
    } finally {
      if (mountedRef.current) {
        setFirstLoadDone(true);
      }
    }
  }, [dispatch, flash]);

  // ==========================================================
  // Refresh When Screen Focuses
  // ==========================================================

  useFocusEffect(
    useCallback(() => {
      load();

      return undefined;
    }, [load]),
  );

  // ==========================================================
  // Respond to Connection Request
  // ==========================================================

  const respond = useCallback(
    async (request, accept) => {
      if (!request?.request_id) return;

      if (busyIds?.[request.request_id]) return;

      try {
        await dispatch(
          respondToRequest({
            request,
            accept,
          }),
        ).unwrap();

        if (accept) {
          await dispatch(fetchConnections({ reset: true })).unwrap();
        }

        flash(accept ? "Connected ✅" : "Request removed");

        await load();
      } catch (error) {
        flash(error?.message || (typeof error === "string" ? error : null) || "Action failed");
      }
    },
    [dispatch, busyIds, flash, load],
  );

  // ==========================================================
  // Open Notification Destination
  // ==========================================================

  const openFromNotification = useCallback(
    (notification) => {
      if (!navigation || !notification) return;

      const uid = normSenderId(notification);

      if (!uid) return;

      const type = normType(notification);
      if (notification?.is_moment_notification || type.includes("moment_like")) {
        navigation.navigate("UserProfile", { userId: uid });
        return;
      }

      if (type.includes("message") || type.includes("chat")) {
        navigation.navigate("Chat", {
          user: {
            user_id: String(uid),
            name: notification?.sender_name,
            username: notification?.sender_username,
          },
          user_id: String(uid),
        });
      } else {
        navigation.navigate("UserProfile", {
          userId: uid,
        });
      }
    },
    [navigation],
  );

  // ==========================================================
  // Mark Notification as Read
  // ==========================================================

  const markRead = useCallback(
    (notification) => {
      if (!notification) return;

      if (!notification.is_read && notification.id) {
        dispatch(markReadOptimistic(notification.id));
        dispatch(markNotificationRead(notification)).catch((error) => {});
      }

      openFromNotification(notification);
    },
    [dispatch, openFromNotification],
  );

  // ==========================================================
  // Activity Press Handler
  // ==========================================================

  const handleActivityPress = useCallback(
    (notification) => {
      markRead(notification);
    },
    [markRead],
  );

  // ==========================================================
  // Request Handlers
  // ==========================================================

  const handleAccept = useCallback(
    (request) => {
      respond(request, true);
    },
    [respond],
  );

  const handleReject = useCallback(
    (request) => {
      respond(request, false);
    },
    [respond],
  );

  // ==========================================================
  // Pull to Refresh
  // ==========================================================

  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      await load();
    } finally {
      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }, [load]);

  // ==========================================================
  // Derived States
  // ==========================================================

  const normalizedSearch = search.trim().toLowerCase();
  const visibleRequests = requests.filter((request) => {
    const value = `${request?.sender_name || ""} ${request?.sender_username || ""}`.toLowerCase();
    return value.includes(normalizedSearch);
  });
  const rangeOptions = [
    { label: "Last 7 Days", value: "7d" },
    { label: "Last 1 month", value: "1m" },
    { label: "Last 3 months", value: "3m" },
    { label: "Last 6 months", value: "6m" },
  ];
  const rangeStart = new Date();
  if (activityRange === "7d") rangeStart.setDate(rangeStart.getDate() - 7);
  else if (activityRange === "1m") rangeStart.setMonth(rangeStart.getMonth() - 1);
  else if (activityRange === "3m") rangeStart.setMonth(rangeStart.getMonth() - 3);
  else rangeStart.setMonth(rangeStart.getMonth() - 6);

  const visibleOthers = others.filter((notification) => {
    const value =
      `${notification?.sender_name || ""} ${notification?.sender_username || ""} ${notification?.message || ""}`.toLowerCase();
    const rawDate = notification?.created_at;
    const notificationDate =
      typeof rawDate === "number"
        ? new Date(rawDate < 1000000000000 ? rawDate * 1000 : rawDate)
        : new Date(rawDate);
    const isInRange =
      !rawDate || (!Number.isNaN(notificationDate.getTime()) && notificationDate >= rangeStart);
    return value.includes(normalizedSearch) && isInRange;
  });

  const hasData = requests.length > 0 || others.length > 0;

  const showSkeleton = !firstLoadDone && !hasData;

  const empty = firstLoadDone && !hasData;

  // ==========================================================
  // UI
  // ==========================================================

  return renderNotifications({
    navigation,
    user,
    search,
    setSearch,
    unreadCount,
    refreshing,
    onRefresh,
    showSkeleton,
    empty,
    normalizedSearch,
    visibleRequests,
    busyIds,
    handleAccept,
    handleReject,
    visibleOthers,
    setRangeMenuOpen,
    rangeMenuOpen,
    rangeOptions,
    setActivityRange,
    activityRange,
    handleActivityPress,
    firstLoadDone,
    hasData,
    toast,
  });
}
