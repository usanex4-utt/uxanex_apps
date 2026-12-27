import { View, Text, Pressable, Platform } from "react-native";
import { fmt } from "../../../lib/fmt";

// ==================================================
// PLATFORM SHADOW HELPER
// ==================================================
export const getGlowShadow = (size = 9) =>
  Platform.select({
    web: {
      boxShadow: `0px 0px ${size}px rgba(22, 133, 255, 1)`,
    },
    default: {
      shadowColor: "#1685ff",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 1,
      shadowRadius: size,
      elevation: 8,
    },
  });

// ==================================================
// LINK CHIP
// ==================================================
// ==================================================
// PROFILE LINKS
// ==================================================
// ==================================================
// PROFILE STAT
// ==================================================
export const Stat = ({ n, l, last, onPress }) => (
  <Pressable onPress={onPress} className="flex-1 items-center py-2 active:opacity-60">
    <Text className="text-white text-[19px] font-extrabold tracking-tight">{fmt(n)}</Text>

    <Text className="text-[#71809a] text-[11px] mt-0.5">{l}</Text>
  </Pressable>
);

// ==================================================
// PROFILE STATS
// ==================================================
export const ProfileStats = ({
  stats,
  onPressFollowers,
  onPressConnected,
  onPressFollowing,
  onPressPosts,
}) => (
  <View className="flex-row mx-4  rounded-3xl bg-black border-0">
    <Stat n={stats.followers} l="Followers" onPress={onPressFollowers} />

    <Stat n={stats.connected} l="Connected" onPress={onPressConnected} />

    <Stat n={stats.following} l="Following" onPress={onPressFollowing} />

    <Stat n={stats.posts} l="Posts" last onPress={onPressPosts} />
  </View>
);
