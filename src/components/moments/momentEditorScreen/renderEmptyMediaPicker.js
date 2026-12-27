import { View, Text, Pressable, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function renderEmptyMediaPicker({
  type,
  effectModalOpen,
  fontModalOpen,
  pickGifFromDevice,
  setPressedToolbarIcon,
  pressedToolbarIcon,
  gifGalleryAssets,
  setAudienceOpen,
  audience,
}) {
  return (
    !(type === "video" || type === "image") && (
      <View
        style={{
          position: "absolute",
          left: 20,
          right: 20,
          bottom: 24,
          zIndex: 60,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          display: effectModalOpen || fontModalOpen ? "none" : "flex",
        }}
      >
        {type === "gif" && (
          <Pressable
            onPress={pickGifFromDevice}
            onPressIn={() => setPressedToolbarIcon("gif-gallery")}
            onPressOut={() => setPressedToolbarIcon(null)}
            style={{
              width: 54,
              height: 54,
              borderRadius: 27,
              overflow: "hidden",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.17)",
              borderWidth: 1.2,
              borderColor: "rgba(255,255,255,0.58)",
              elevation: 8,
              transform: [{ scale: pressedToolbarIcon === "gif-gallery" ? 1.12 : 1 }],
            }}
          >
            {gifGalleryAssets[0]?.uri ? (
              <Image
                source={{ uri: gifGalleryAssets[0].uri }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="images-outline" size={24} color="#fff" />
            )}
          </Pressable>
        )}
        <Pressable
          onPress={() => setAudienceOpen(true)}
          onPressIn={() => setPressedToolbarIcon("connections")}
          onPressOut={() => setPressedToolbarIcon(null)}
          style={{
            minWidth: 184,
            height: 52,
            paddingHorizontal: 22,
            borderRadius: 26,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.17)",
            borderWidth: 1.2,
            borderColor: "rgba(255,255,255,0.58)",
            shadowColor: "#ffffff",
            shadowOpacity: 0.2,
            shadowRadius: 14,
            elevation: 7,
            transform: [{ scale: pressedToolbarIcon === "connections" ? 1.09 : 1 }],
          }}
        >
          <Ionicons
            name="people-outline"
            size={pressedToolbarIcon === "connections" ? 24 : 21}
            color="#fff"
            style={{ marginRight: 10 }}
          />
          <Text style={{ color: "#fff", fontSize: 15, fontWeight: "800", letterSpacing: 0.3 }}>
            {audience === "connections"
              ? "Connections"
              : audience === "following"
                ? "Following"
                : audience === "followers"
                  ? "Followers"
                  : audience === "only_me"
                    ? "Only me"
                    : "Selected people"}
          </Text>
          <Ionicons
            name="chevron-down"
            size={17}
            color="rgba(255,255,255,0.85)"
            style={{ marginLeft: 9 }}
          />
        </Pressable>
      </View>
    )
  );
}
