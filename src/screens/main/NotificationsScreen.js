import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  Text,
  Pressable,
  ScrollView,
  RefreshControl,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";

import RequestCard from "../../components/notifications/RequestCard";
import ActivityCard from "../../components/notifications/ActivityCard";
import NotificationSkeleton from "../../components/notifications/NotificationSkeleton";

import {
  normType,
  normSenderId,
} from "../../components/notifications/notificationUtils";

import {
  fetchNotifications,
  respondToRequest,
  markNotificationRead,
  markAllRead,
} from "../../store/slices/notificationsSlice";

import {
  selectRequests,
  selectActivity,
  selectBusyIds,
  selectUnreadCount,
} from "../../store/selectors";
import { fetchConnections } from "../../store/slices/connectionsSlice";

// Section Title
const SectionTitle = ({ title, count }) => (
  <View className="flex-row items-center mb-3 px-1">
    <Text className="text-white text-[17px] font-extrabold tracking-tight">
      {title}
    </Text>

    <View className="ml-2.5 min-w-[22px] h-[22px] px-1.5 rounded-full bg-brand/15 border border-brand/30 items-center justify-center">
      <Text className="text-brand text-[11px] font-bold">{count}</Text>
    </View>
  </View>
);

export default function NotificationsScreen({ navigation }) {
  const dispatch = useDispatch();

  // Redux selectors
  const requests = useSelector(selectRequests);
  const others = useSelector(selectActivity);
  const busyIds = useSelector(selectBusyIds);
  const unreadCount = useSelector(selectUnreadCount);

  // Local states
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState("");
  const [firstLoadDone, setFirstLoadDone] = useState(false);

  const toastTimer = useRef(null);

  // Toast message
  const flash = useCallback((message) => {
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }

    setToast(message);

    toastTimer.current = setTimeout(() => {
      setToast("");
    }, 2200);
  }, []);

  // Cleanup toast timer
  useEffect(() => {
    return () => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
      }
    };
  }, []);

  // Fetch notifications
  const load = useCallback(async () => {
    try {
      await dispatch(fetchNotifications()).unwrap();
    } catch (e) {
      flash(e?.message || "Failed to load notifications");
    } finally {
      // Always mark first load done — success OR failure.
      // This flips the skeleton off and shows empty state on genuine empty.
      setFirstLoadDone(true);
    }
  }, [dispatch, flash]);

  // Refresh notifications when screen gets focused
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // Respond to connection request
  const respond = useCallback(
    async (request, accept) => {
      if (busyIds[request.request_id]) {
        return;
      }

      try {
        await dispatch(
          respondToRequest({
            request,
            accept,
          })
        ).unwrap();

                if (accept) {
          await dispatch(
            fetchConnections({ reset: true })
          ).unwrap();
                }

        flash(accept ? "Connected ✅" : "Request removed");

        await load();
      } catch (e) {
        flash(e?.message || "Action failed");
      }
    },
    [dispatch, busyIds, flash, load]
  );

  // Open notification destination
  const openFromNotification = useCallback(
    (notification) => {
      if (!navigation || !notification) {
        return;
      }

      const uid = normSenderId(notification);

      if (!uid) {
        return;
      }

      const type = normType(notification);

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
    [navigation]
  );

  // Mark notification as read
  const markRead = useCallback(
    (notification) => {
      if (!notification) {
        return;
      }

      if (notification.is_read) {
        openFromNotification(notification);
        return;
      }

      dispatch(markNotificationRead(notification.id));
      openFromNotification(notification);
    },
    [dispatch, openFromNotification]
  );

  // Stable ActivityCard handler
  const handleActivityPress = useCallback(
    (notification) => {
      markRead(notification);
    },
    [markRead]
  );

  // Stable RequestCard handlers
  const handleAccept = useCallback(
    (request) => {
      respond(request, true);
    },
    [respond]
  );

  const handleReject = useCallback(
    (request) => {
      respond(request, false);
    },
    [respond]
  );

  // Mark all notifications as read
  const markAll = useCallback(async () => {
    const unread = others.filter((notification) => !notification.is_read);

    if (!unread.length) {
      return flash("Nothing to mark");
    }

    try {
      await dispatch(markAllRead()).unwrap();
      flash("All marked as read");
    } catch {
      flash("Marked some — retrying");
      load();
    }
  }, [others, dispatch, flash, load]);

  // Pull to refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  // Derived states
  const hasData = requests.length > 0 || others.length > 0;

  // Skeleton on FIRST mount + before any fetch resolves.
  const showSkeleton = !firstLoadDone && !hasData;

  // Empty state only when first fetch is truly done and no data.
  const empty = firstLoadDone && !hasData;

  return (
    <SafeAreaView className="flex-1 bg-[#070b12]" edges={["top"]}>
      {/* Header */}
      <View className="h-[68px] flex-row items-center justify-between px-5">
        <View>
          <Text className="text-white text-[26px] font-extrabold tracking-tight">
            Notifications
          </Text>

          <Text className="text-[#71809a] text-[12px] mt-0.5">
            {unreadCount > 0
              ? `${unreadCount} new ${
                  unreadCount === 1 ? "update" : "updates"
                }`
              : "You're all caught up"}
          </Text>
        </View>

        <Pressable
          onPress={markAll}
          hitSlop={10}
          className="w-11 h-11 rounded-full bg-white/6 border border-white/10 items-center justify-center active:opacity-70"
        >
          <Ionicons name="checkmark-done" size={20} color="#8fb4ff" />
        </Pressable>
      </View>

      {/* Notifications List */}
      <ScrollView
        contentContainerClassName="px-4 pt-2 pb-28"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor="#247cff"
            onRefresh={onRefresh}
          />
        }
      >
        {/* Skeleton — first load in flight */}
        {showSkeleton && <NotificationSkeleton />}

        {/* Empty State — only when first fetch is done and no data */}
        {empty && (
          <View className="items-center pt-20 px-10">
            <View className="w-24 h-24 rounded-full bg-brand/8 items-center justify-center">
              <View className="w-16 h-16 rounded-full bg-brand/15 border border-brand/30 items-center justify-center">
                <Ionicons
                  name="notifications-outline"
                  size={30}
                  color="#6aa8ff"
                />
              </View>
            </View>

            <Text className="text-white text-[19px] font-extrabold mt-5">
              No notifications yet
            </Text>

            <Text className="text-[#71809a] text-[13px] text-center leading-5 mt-1.5">
              New connection requests and updates will appear here.
            </Text>
          </View>
        )}

        {/* Connection Requests */}
        {requests.length > 0 && (
          <View className="mb-6">
            <SectionTitle title="Connection requests" count={requests.length} />

            {requests.map((request) => (
              <RequestCard
                key={request.request_id}
                request={request}
                busy={!!busyIds[request.request_id]}
                onAccept={() => handleAccept(request)}
                onReject={() => handleReject(request)}
              />
            ))}
          </View>
        )}

        {/* Activity Notifications */}
        {others.length > 0 && (
          <View>
            <SectionTitle title="Activity" count={others.length} />

            {others.map((notification) => (
              <ActivityCard
                key={notification.id}
                notification={notification}
                onPress={handleActivityPress}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Toast */}
      {toast ? (
        <View
          pointerEvents="none"
          className="absolute bottom-8 self-center flex-row items-center px-4 py-3 rounded-full bg-[#111923] border border-white/12"
        >
          <Ionicons name="information-circle" size={16} color="#6aa8ff" />

          <Text className="text-ink text-[13px] font-medium ml-2">
            {toast}
          </Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
