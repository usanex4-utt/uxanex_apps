import { View, Text, Pressable, ScrollView, Image, Platform, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MOMENT_VIDEO_EFFECTS } from "./helpers";

export function renderEffectModalOpenModal({
  effectModalOpen,
  cancelEffectEditor,
  setPressedToolbarIcon,
  pressedToolbarIcon,
  finishEffectEditor,
  setEffectViewportWidth,
  effectScrollRef,
  effectViewportWidth,
  setSelectedEffect,
  selectedEffect,
}) {
  return (
    <Modal
      visible={effectModalOpen}
      transparent
      animationType="fade"
      onRequestClose={cancelEffectEditor}
    >
      <View style={{ flex: 1, justifyContent: "space-between", backgroundColor: "transparent" }}>
        <Pressable
          onPress={cancelEffectEditor}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
        <View
          style={{
            marginTop: Platform.OS === "ios" ? 58 : 42,
            marginHorizontal: 20,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 10,
          }}
        >
          <Pressable
            onPress={cancelEffectEditor}
            onPressIn={() => setPressedToolbarIcon("effect-back")}
            onPressOut={() => setPressedToolbarIcon(null)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.16)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.24)",
              transform: [{ scale: pressedToolbarIcon === "effect-back" ? 1.09 : 1 }],
            }}
          >
            <Ionicons name="arrow-back" size={26} color="#fff" />
          </Pressable>
          <Pressable
            onPress={finishEffectEditor}
            onPressIn={() => setPressedToolbarIcon("effect-done")}
            onPressOut={() => setPressedToolbarIcon(null)}
            style={{
              minWidth: 76,
              height: 44,
              paddingHorizontal: 16,
              borderRadius: 14,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.16)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.24)",
              transform: [{ scale: pressedToolbarIcon === "effect-done" ? 1.09 : 1 }],
            }}
          >
            <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>Done</Text>
          </Pressable>
        </View>
        <View
          style={{
            paddingBottom: Platform.OS === "ios" ? 28 : 22,
            backgroundColor: "transparent",
          }}
        >
          <View
            style={{ position: "relative", marginBottom: 18 }}
            onLayout={(event) => setEffectViewportWidth(event.nativeEvent.layout.width || 360)}
          >
            <ScrollView
              ref={effectScrollRef}
              horizontal
              snapToInterval={88}
              snapToAlignment="start"
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                alignItems: "center",
                paddingHorizontal: Math.max(0, (effectViewportWidth - 88) / 2),
                paddingVertical: 8,
              }}
              onMomentumScrollEnd={(event) => {
                const index = Math.max(
                  0,
                  Math.min(
                    MOMENT_VIDEO_EFFECTS.length - 1,
                    Math.round(event.nativeEvent.contentOffset.x / 88),
                  ),
                );
                setSelectedEffect(MOMENT_VIDEO_EFFECTS[index].id);
              }}
            >
              {MOMENT_VIDEO_EFFECTS.map((effect) => {
                const isSelected = selectedEffect === effect.id;
                const diameter = isSelected ? 96 : 72;
                return (
                  <Pressable
                    key={effect.id}
                    onPress={() => {
                      setSelectedEffect(effect.id);
                      effectScrollRef.current?.scrollTo({
                        x: MOMENT_VIDEO_EFFECTS.findIndex((item) => item.id === effect.id) * 88,
                        animated: true,
                      });
                    }}
                    style={{
                      width: 88,
                      height: 104,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: diameter,
                        height: diameter,
                        borderRadius: diameter / 2,
                        borderWidth: isSelected ? 4 : 1,
                        borderColor: isSelected ? "#ffffff" : "rgba(255,255,255,0.35)",
                        padding: 3,
                        backgroundColor: "#171b24",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                      }}
                    >
                      <Image
                        source={{ uri: effect.thumbnail }}
                        style={{
                          width: "100%",
                          height: "100%",
                          borderRadius: diameter / 2,
                          position: "absolute",
                        }}
                        resizeMode="cover"
                      />
                      {effect.id !== "original" ? (
                        <View
                          pointerEvents="none"
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            borderRadius: diameter / 2,
                            backgroundColor: effect.color,
                          }}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          <View
            style={{
              alignSelf: "center",
              width: "74%",
              minHeight: 62,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 22,
              paddingVertical: 12,
              borderRadius: 34,
              backgroundColor: "rgba(35,39,45,0.38)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.16)",
            }}
          >
            <Ionicons name="bookmark-outline" size={24} color="#d6d9df" />
            <Text
              numberOfLines={1}
              style={{
                color: "#fff",
                fontSize: 16,
                fontWeight: "700",
                marginHorizontal: 12,
                flex: 1,
                textAlign: "center",
              }}
            >
              {MOMENT_VIDEO_EFFECTS.find((e) => e.id === selectedEffect)?.name || "Original"}
            </Text>
            <Pressable onPress={cancelEffectEditor} style={{ padding: 2 }}>
              <Ionicons name="close-circle-outline" size={27} color="#d6d9df" />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
