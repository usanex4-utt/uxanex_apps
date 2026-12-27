import { View, Text, Pressable, ScrollView, Modal, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MOMENT_OPTIONS } from "./helpers";

export function renderMomentCreateOpenModal({
  momentCreateOpen,
  momentSheetY,
  closeMomentSheet,
  sheetMaxHeight,
  sheetPadH,
  sheetBottomPad,
  momentSheetPan,
  sheetTitleSize,
  openMomentVideoPicker,
  navigation,
  cardWidth,
  cardMinHeight,
  isNarrow,
  gridGap,
}) {
  return (
    <Modal
      visible={momentCreateOpen}
      transparent
      animationType="fade"
      statusBarTranslucent
      onShow={() => momentSheetY.setValue(0)}
      onRequestClose={closeMomentSheet}
    >
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(0,0,0,0.72)" }}>
        <Pressable
          onPress={closeMomentSheet}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
        />

        <Animated.View
          style={{
            maxHeight: sheetMaxHeight,
            width: "100%",
            backgroundColor: "#17191F",
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
            paddingTop: 12,
            paddingHorizontal: sheetPadH,
            paddingBottom: sheetBottomPad,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
            transform: [{ translateY: momentSheetY }],
          }}
        >
          {/* Drag Handle + Header */}
          <View {...momentSheetPan.panHandlers} className="items-center pb-4">
            <View className="w-11 h-1.5 rounded-full mb-4" style={{ backgroundColor: "#555B68" }} />

            <View className="flex-row items-center justify-between w-full">
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text
                  className="text-white font-bold"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    fontSize: sheetTitleSize,
                    letterSpacing: -0.7,
                  }}
                >
                  Create Moment
                </Text>
                <Text className="text-[13px] mt-1" numberOfLines={1} style={{ color: "#9298A5" }}>
                  Share a little piece of your world.
                </Text>
              </View>

              <Pressable
                onPress={closeMomentSheet}
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{ backgroundColor: "#252832" }}
              >
                <Ionicons name="close" size={21} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          {/* Scrollable content so small screens never clip */}
          <ScrollView showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never">
            <Text
              className="text-[11px] font-bold mb-3"
              style={{ color: "#777F90", letterSpacing: 1.5 }}
            >
              CHOOSE YOUR MOMENT
            </Text>

            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
              }}
            >
              {MOMENT_OPTIONS.map((item) => (
                <Pressable
                  key={item.type}
                  onPress={() => {
                    if (item.type === "video") {
                      openMomentVideoPicker();
                      return;
                    }

                    closeMomentSheet();

                    navigation.navigate("MomentCreate", {
                      initialType: item.type,
                    });
                  }}
                  className="rounded-2xl active:opacity-80"
                  style={{
                    width: cardWidth,
                    minHeight: cardMinHeight,
                    padding: isNarrow ? 10 : 12,
                    marginBottom: gridGap,
                    backgroundColor: "#20232C",
                    borderWidth: 1,
                    borderColor: "#303440",
                  }}
                >
                  <View
                    className="rounded-xl items-center justify-center"
                    style={{
                      width: isNarrow ? 36 : 40,
                      height: isNarrow ? 36 : 40,
                      backgroundColor: item.bg,
                    }}
                  >
                    <Ionicons name={item.icon} size={isNarrow ? 20 : 22} color={item.color} />
                  </View>

                  <Text
                    className="text-white font-bold mt-2"
                    numberOfLines={1}
                    style={{ fontSize: isNarrow ? 13 : 14 }}
                  >
                    {item.label}
                  </Text>

                  <Text
                    className="mt-0.5"
                    numberOfLines={1}
                    style={{
                      color: "#9298A5",
                      fontSize: isNarrow ? 9.5 : 10,
                    }}
                  >
                    {item.subtitle}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View
              className="flex-row items-center justify-center mt-1 pt-3"
              style={{ borderTopWidth: 1, borderTopColor: "#292D37" }}
            >
              <Ionicons name="sparkles" size={14} color="#A78BFA" />
              <Text className="text-[11px] ml-2" style={{ color: "#9298A5" }}>
                Every moment deserves to be shared.
              </Text>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
