import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function renderImageError({ failedUrl, uri, setImgError, setImgLoading, setFailedUrl }) {
  return (
    <View className="flex-1 items-center justify-center px-6">
      <Ionicons name="alert-circle-outline" size={44} color="#ff6b6b" />

      <Text className="text-white text-[15px] font-semibold mt-3 text-center">
        Failed to load image
      </Text>

      <Text className="text-white/60 text-[11px] mt-2 text-center" numberOfLines={4}>
        {failedUrl || uri}
      </Text>

      <Pressable
        onPress={() => {
          setImgError(false);
          setImgLoading(true);
          setFailedUrl(null);
        }}
        className="mt-4 px-5 h-10 rounded-full bg-[#247cff] items-center justify-center"
      >
        <Text className="text-white font-bold text-[13px]">Retry</Text>
      </Pressable>
    </View>
  );
}
