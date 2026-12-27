import { View, Text, Pressable, ScrollView, RefreshControl, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import RequestCard from "../../../components/notifications/RequestCard";
import ActivityCard from "../../../components/notifications/ActivityCard";
import NotificationSkeleton from "../../../components/notifications/NotificationSkeleton";
import { SectionTitle } from "./helpers";
import { styles } from "./styles";

export function renderNotifications({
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
}) {
  return (
    <SafeAreaView className="flex-1 bg-[#070b12]" edges={["top"]}>
      {/* Header */}

      <View className="px-5 pt-2 pb-3">
        <View className="h-12 flex-row items-center">
          {/* BACK BUTTON */}
          <Pressable
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-white/5 border border-white/10 items-center justify-center mr-3"
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Pressable>

          {/* USERNAME */}
          <Text className="flex-1 text-white text-[20px] font-extrabold" numberOfLines={1}>
            @{user?.username || user?.user_name || user?.name || "UtaNexa User"}
          </Text>
        </View>
        <View className="mt-3 h-[52px] rounded-full bg-[#24272d] flex-row items-center px-4">
          <Ionicons name="search-outline" size={21} color="#d1d5db" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search notifications"
            placeholderTextColor="#9ca3af"
            className="flex-1 ml-3 text-white text-[16px]"
            returnKeyType="search"
          />
          {!!search && (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <Ionicons name="close-circle" size={19} color="#9ca3af" />
            </Pressable>
          )}
        </View>
        <View className="mt-6 flex-row items-center justify-between">
          <View>
            <Text className="text-white text-[25px] font-extrabold tracking-tight">
              Notifications
            </Text>
            <Text className="text-[#9ca3af] text-[12px] mt-0.5">
              {unreadCount > 0
                ? `${unreadCount} new ${unreadCount === 1 ? "update" : "updates"}`
                : "You're all caught up"}
            </Text>
          </View>
        </View>
      </View>

      {/* Notifications List */}

      <ScrollView
        contentContainerClassName="px-5 pt-1 pb-28"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} tintColor="#247cff" onRefresh={onRefresh} />
        }
      >
        {/* Loading Skeleton */}

        {showSkeleton && <NotificationSkeleton />}

        {/* Empty State */}

        {empty && !normalizedSearch && (
          <View className="items-center pt-20 px-10">
            <View className="w-24 h-24 rounded-full bg-brand/8 items-center justify-center">
              <View className="w-16 h-16 rounded-full bg-brand/15 border border-brand/30 items-center justify-center">
                <Ionicons name="notifications-outline" size={30} color="#6aa8ff" />
              </View>
            </View>

            <Text className="text-white text-[19px] font-extrabold mt-5">No notifications yet</Text>

            <Text className="text-[#71809a] text-[13px] text-center leading-5 mt-1.5">
              New connection requests and updates will appear here.
            </Text>
          </View>
        )}

        {/* Connection Requests */}

        {visibleRequests.length > 0 && (
          <View className="mb-6">
            <SectionTitle title="Connection requests" count={visibleRequests.length} />

            {visibleRequests.map((request) => (
              <RequestCard
                key={request.request_id}
                request={request}
                busy={!!busyIds?.[request.request_id]}
                onAccept={() => handleAccept(request)}
                onReject={() => handleReject(request)}
              />
            ))}
          </View>
        )}

        {/* Activity Notifications */}

        {visibleOthers.length > 0 && (
          <View>
            <View className="flex-row items-center mb-3 px-1 relative" style={{ zIndex: 20 }}>
              <Text className="text-white text-[17px] font-extrabold tracking-tight">Activity</Text>
              <View className="ml-2.5 min-w-[22px] h-[22px] px-1.5 rounded-full bg-brand/15 border border-brand/30 items-center justify-center">
                <Text className="text-brand text-[11px] font-bold">{visibleOthers.length}</Text>
              </View>
              <View className="ml-auto relative">
                <Pressable
                  onPress={() => setRangeMenuOpen((open) => !open)}
                  hitSlop={10}
                  className="h-8 w-8 items-center justify-center rounded-full active:bg-white/10"
                  accessibilityRole="button"
                  accessibilityLabel="Choose notification date range"
                >
                  <Ionicons
                    name={rangeMenuOpen ? "chevron-up" : "chevron-down"}
                    size={18}
                    color="#d1d5db"
                  />
                </Pressable>
                {rangeMenuOpen && (
                  <View
                    className="absolute right-0 top-9 w-40 rounded-xl bg-[#202630] border border-white/10 py-1 shadow-lg"
                    style={{ zIndex: 50, elevation: 12 }}
                  >
                    {rangeOptions.map((option) => (
                      <Pressable
                        key={option.value}
                        onPress={() => {
                          setActivityRange(option.value);
                          setRangeMenuOpen(false);
                        }}
                        className="px-3 py-2.5 flex-row items-center justify-between active:bg-white/10"
                      >
                        <Text
                          className={
                            activityRange === option.value
                              ? "text-white font-bold text-[13px]"
                              : "text-[#cbd5e1] text-[13px]"
                          }
                        >
                          {option.label}
                        </Text>
                        {activityRange === option.value ? (
                          <Ionicons name="checkmark" size={15} color="#60a5fa" />
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </View>

            {visibleOthers.length === 0 ? (
              <Text className="text-[#9ca3af] text-[13px] py-3">
                No notifications in this period.
              </Text>
            ) : null}
            {visibleOthers.map((notification) => (
              <ActivityCard
                key={notification.id}
                notification={notification}
                onPress={handleActivityPress}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {firstLoadDone && !hasData && normalizedSearch ? (
        <View className="items-center pt-12">
          <Text className="text-[#9ca3af] text-[14px]">No matching notifications</Text>
        </View>
      ) : null}

      {/* Toast */}

      {toast ? (
        <View style={styles.toastWrapper}>
          <View style={styles.toastInner}>
            <Ionicons name="information-circle" size={16} color="#6aa8ff" />

            <Text className="text-ink text-[13px] font-medium ml-2">{toast}</Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
