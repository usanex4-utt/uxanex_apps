import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MAX_WIDTH } from "./helpers";

export function PostsHeader({ activeFeed, onChangeFeed, onCreate }) {
  return (
    <View className="w-full self-center px-4 pt-2" style={{ maxWidth: MAX_WIDTH }}>
      <View className="flex-row items-center justify-between">
        <Text className="text-white text-[26px] font-extrabold">Posts</Text>
        <Pressable
          onPress={onCreate}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Create post"
          className="w-10 h-10 rounded-full bg-[#1685FF] items-center justify-center active:opacity-75"
        >
          <Ionicons name="add" size={26} color="#FFFFFF" />
        </Pressable>
      </View>
      <View className="flex-row mt-1">
        {[
          ["for_you", "For You"],
          ["following", "Following"],
        ].map(([key, label]) => (
          <Pressable key={key} onPress={() => onChangeFeed(key)} className="mr-6 py-2">
            <Text
              className={
                "text-[15px] font-bold " + (activeFeed === key ? "text-white" : "text-[#858B98]")
              }
            >
              {label}
            </Text>
            <View
              className={
                "h-[2px] mt-1 rounded-full " +
                (activeFeed === key ? "bg-[#1685FF]" : "bg-transparent")
              }
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
