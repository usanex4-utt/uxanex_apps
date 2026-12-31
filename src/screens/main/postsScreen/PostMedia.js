import { useState } from "react";
import { View, Text, Image, Pressable, FlatList, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MAX_WIDTH } from "./helpers";

export function PostMedia({ media, overlay }) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  // Fixed pixel size: "100%" height can collapse to 0 inside a horizontal list
  const width = Math.min(screenWidth, MAX_WIDTH) - 24;
  const height = Math.min(width * 1.25, screenHeight * 0.6);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState({});

  const renderItem = ({ item }) => (
    <View style={{ width, height }} className="items-center justify-center bg-[#111827]">
      {item.type === "video" ? (
        <View className="items-center">
          <Ionicons name="videocam" size={48} color="#FFFFFF" />
          <Text className="text-white text-xs mt-2">Video</Text>
        </View>
      ) : failed[item.url] ? (
        <View className="items-center px-5">
          <Ionicons name="image-outline" size={42} color="#8792A5" />
          <Text className="text-[#929BAA] text-xs mt-3">Unable to load image</Text>
          <Text className="text-[#697386] text-[10px] mt-1" numberOfLines={3}>
            {item.url}
          </Text>
          <Pressable
            onPress={() => setFailed((old) => ({ ...old, [item.url]: false }))}
            className="mt-3 px-4 py-2 rounded-full bg-white/10"
          >
            <Text className="text-white text-xs">Retry</Text>
          </Pressable>
        </View>
      ) : (
        <Image
          source={{ uri: item.url }}
          style={{ width, height }}
          resizeMode="cover"
          onError={(e) => {
            setFailed((old) => ({ ...old, [item.url]: true }));
          }}
        />
      )}
    </View>
  );

  return (
    <View
      className="self-center rounded-[22px] overflow-hidden bg-[#111827]"
      style={{ width, height }}
    >
      {media.length ? (
        <FlatList
          data={media}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.url}
          renderItem={renderItem}
          extraData={failed}
          onMomentumScrollEnd={(e) => setActive(Math.round(e.nativeEvent.contentOffset.x / width))}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <Ionicons name="image-outline" size={45} color="#687386" />
          <Text className="text-[#929BAA] text-xs mt-2">No image available</Text>
        </View>
      )}

      {media.length > 1 && (
        <>
          <View className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/65">
            <Text className="text-white text-[11px] font-bold">
              {active + 1}/{media.length}
            </Text>
          </View>
          <View className="absolute bottom-3 self-center flex-row gap-1.5">
            {media.map((item, i) => (
              <View
                key={item.url}
                className={`h-1.5 rounded-full ${active === i ? "w-4 bg-white" : "w-1.5 bg-white/50"}`}
              />
            ))}
          </View>
        </>
      )}
      {overlay}
    </View>
  );
}
