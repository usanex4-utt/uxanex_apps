import { View, Text, Pressable, ScrollView, Image, Platform, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Video } from "expo-av";

export function renderDrawModalOpenModal({
  drawModalOpen,
  cancelDrawEditor,
  setDrawStrokes,
  finishDrawEditor,
  drawSizeRef,
  setDrawCanvasSize,
  drawResponder,
  asset,
  type,
  renderDrawOverlay,
  drawCanvasSize,
  setDrawTool,
  drawTool,
  setDrawColor,
  drawColor,
  setDrawWidth,
  drawWidth,
  drawStrokes,
}) {
  return (
    <Modal
      visible={drawModalOpen}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={cancelDrawEditor}
    >
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.96)" }}>
        <View
          style={{
            paddingTop: Platform.OS === "ios" ? 52 : 34,
            paddingHorizontal: 16,
            height: 88,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Pressable
            onPress={cancelDrawEditor}
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: "rgba(255,255,255,0.16)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.22)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </Pressable>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 22 }}>
            <Pressable
              onPress={() => setDrawStrokes((items) => items.slice(0, -1))}
              style={{ padding: 8 }}
            >
              <Ionicons name="arrow-undo" size={23} color="#fff" />
            </Pressable>
            <Pressable onPress={() => setDrawStrokes([])} style={{ padding: 8 }}>
              <Ionicons name="trash-outline" size={22} color="#fff" />
            </Pressable>
          </View>
          <Pressable
            onPress={finishDrawEditor}
            style={{
              height: 40,
              paddingHorizontal: 18,
              borderRadius: 13,
              backgroundColor: "rgba(255,255,255,0.18)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.25)",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>Done</Text>
          </Pressable>
        </View>
        <View
          onLayout={(event) => {
            const size = {
              width: event.nativeEvent.layout.width || 1,
              height: event.nativeEvent.layout.height || 1,
            };
            drawSizeRef.current = size;
            setDrawCanvasSize(size);
          }}
          style={{
            flex: 1,
            marginHorizontal: 10,
            marginVertical: 4,
            borderRadius: 16,
            overflow: "hidden",
            backgroundColor: "rgba(255,255,255,0.025)",
          }}
          {...drawResponder.panHandlers}
        >
          {asset?.uri ? (
            type === "video" ? (
              <Video
                source={{ uri: asset.uri }}
                style={{ position: "absolute", width: "100%", height: "100%" }}
                resizeMode="contain"
                shouldPlay={false}
                isMuted
              />
            ) : (
              <Image
                source={{ uri: asset.uri }}
                resizeMode="contain"
                style={{ position: "absolute", width: "100%", height: "100%" }}
              />
            )
          ) : null}
          {renderDrawOverlay(drawCanvasSize.width, drawCanvasSize.height)}
        </View>
        <View
          style={{
            paddingTop: 14,
            paddingBottom: Platform.OS === "ios" ? 28 : 20,
            paddingHorizontal: 16,
            backgroundColor: "rgba(255,255,255,0.09)",
            borderTopWidth: 1,
            borderTopColor: "rgba(255,255,255,0.12)",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 14 }}>COLORS</Text>
            <Pressable
              onPress={() => setDrawTool((value) => (value === "eraser" ? "pen" : "eraser"))}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 18,
                backgroundColor:
                  drawTool === "eraser" ? "rgba(76,157,255,0.28)" : "rgba(255,255,255,0.12)",
                borderWidth: 1,
                borderColor: drawTool === "eraser" ? "#55aaff" : "rgba(255,255,255,0.18)",
              }}
            >
              <Ionicons name="eraser-outline" size={17} color="#fff" />
              <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>Eraser</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 14, alignItems: "center", paddingBottom: 14 }}
          >
            {[
              "#ffffff",
              "#000000",
              "#ff3b30",
              "#ff9500",
              "#ffcc00",
              "#34c759",
              "#00c7be",
              "#007aff",
              "#5856d6",
              "#af52de",
              "#ff2d55",
              "#8e8e93",
            ].map((color) => (
              <Pressable
                key={color}
                onPress={() => {
                  setDrawColor(color);
                  setDrawTool("pen");
                }}
                style={{
                  width: 29,
                  height: 29,
                  borderRadius: 15,
                  backgroundColor: color,
                  borderWidth: drawColor === color && drawTool === "pen" ? 3 : 1,
                  borderColor: "#fff",
                }}
              />
            ))}
          </ScrollView>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>Brush size</Text>
            {[2, 4, 7, 11, 16].map((size) => (
              <Pressable
                key={size}
                onPress={() => {
                  setDrawWidth(size);
                  setDrawTool("pen");
                }}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  borderWidth: drawWidth === size ? 2 : 0,
                  borderColor: "#fff",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View
                  style={{
                    width: size,
                    height: size,
                    borderRadius: size,
                    backgroundColor: "#fff",
                  }}
                />
              </Pressable>
            ))}
            <Text style={{ color: "#cbd5e1", fontSize: 11 }}>{drawStrokes.length} strokes</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}
