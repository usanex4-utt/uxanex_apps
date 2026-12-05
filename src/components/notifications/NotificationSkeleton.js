import React, { useEffect, useRef } from "react";
import { View, Animated, Platform } from "react-native";

const SkeletonBox = ({ w, h, style, pulse, br = 6 }) => (
  <Animated.View
    style={[
      {
        width: w,
        height: h,
        backgroundColor: "#17212c",
        borderRadius: br,
        opacity: pulse,
      },
      style,
    ]}
  />
);

/* ── Matches RequestCard (collapsed state) ── */
const RequestRowSkeleton = ({ pulse }) => (
  <View className="mb-3 rounded-[22px] border border-[#2459a5]/50 bg-[#0b1427] px-3.5 py-4 flex-row items-center">

    {/* Avatar + ring */}
    <View className="mr-3 rounded-full border border-[#398cff]/50 p-0.5">
      <SkeletonBox w={45} h={45} br={22.5} pulse={pulse} />
    </View>

    {/* Username + request message + time */}
    <View className="flex-1">
      <SkeletonBox w="55%" h={13} pulse={pulse} />

      <SkeletonBox
        w="78%"
        h={11}
        style={{ marginTop: 8 }}
        pulse={pulse}
      />

      <SkeletonBox
        w="28%"
        h={10}
        style={{ marginTop: 8 }}
        pulse={pulse}
      />
    </View>

    {/* Chevron circle */}
    <SkeletonBox
      w={36}
      h={36}
      br={18}
      style={{ marginLeft: 8 }}
      pulse={pulse}
    />
  </View>
);

/* ── Matches ActivityCard ── */
const ActivityRowSkeleton = ({ pulse }) => (
  <View className="flex-row items-center p-3.5 mb-2.5 rounded-3xl border border-white/8 bg-surface">

    {/* Avatar + type badge */}
    <View className="relative">
      <SkeletonBox w={46} h={46} br={23} pulse={pulse} />

      <View className="absolute -right-1 -bottom-1 w-[22px] h-[22px] rounded-full bg-[#070b12] items-center justify-center">
        <SkeletonBox w={18} h={18} br={9} pulse={pulse} />
      </View>
    </View>

    {/* Message + time */}
    <View className="flex-1 ml-3.5">
      <SkeletonBox w="85%" h={13} pulse={pulse} />

      <SkeletonBox
        w="40%"
        h={10}
        style={{ marginTop: 8 }}
        pulse={pulse}
      />
    </View>

    {/* Unread dot */}
    <SkeletonBox
      w={10}
      h={10}
      br={5}
      style={{ marginLeft: 10 }}
      pulse={pulse}
    />
  </View>
);

export default function NotificationSkeleton({
  requestCount = 2,
  activityCount = 5,
}) {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    // Native driver is not supported on React Native Web.
    const useNativeDriver = Platform.OS !== "web";

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver,
        }),

        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 700,
          useNativeDriver,
        }),
      ])
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [pulse]);

  return (
    <View>

      {/* Request section title placeholder */}
      <View className="flex-row items-center mb-3 px-1">
        <SkeletonBox
          w={140}
          h={17}
          br={4}
          pulse={pulse}
        />

        <SkeletonBox
          w={22}
          h={22}
          br={11}
          style={{ marginLeft: 10 }}
          pulse={pulse}
        />
      </View>

      {/* Request skeletons */}
      {Array.from({ length: requestCount }, (_, i) => (
        <RequestRowSkeleton
          key={`req-${i}`}
          pulse={pulse}
        />
      ))}

      {/* Activity section title placeholder */}
      <View className="flex-row items-center mb-3 px-1 mt-3">
        <SkeletonBox
          w={80}
          h={17}
          br={4}
          pulse={pulse}
        />

        <SkeletonBox
          w={22}
          h={22}
          br={11}
          style={{ marginLeft: 10 }}
          pulse={pulse}
        />
      </View>

      {/* Activity skeletons */}
      {Array.from({ length: activityCount }, (_, i) => (
        <ActivityRowSkeleton
          key={`act-${i}`}
          pulse={pulse}
        />
      ))}

    </View>
  );
}

export { RequestRowSkeleton, ActivityRowSkeleton };
