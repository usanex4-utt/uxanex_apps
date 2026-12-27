import { View, Text, TextInput, Pressable, ScrollView, Platform, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FONT_STYLES } from "./helpers";

export function renderFontModalOpenModal({
  fontModalOpen,
  cancelFontEditor,
  setPressedToolbarIcon,
  pressedToolbarIcon,
  finishFontEditor,
  fontKeyboardHeight,
  fontInputRef,
  caption,
  setCaption,
  textColor,
  fontSize,
  fontStyleId,
  italicEnabled,
  textAlign,
  textBackgroundEnabled,
  fontModalPanResponder,
  setFontStyleId,
}) {
  return (
    <Modal
      visible={fontModalOpen}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={cancelFontEditor}
    >
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.22)" }}>
        <View
          style={{
            position: "absolute",
            top: Platform.OS === "ios" ? 52 : 34,
            left: 18,
            right: 18,
            zIndex: 5,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Pressable
            onPress={cancelFontEditor}
            onPressIn={() => setPressedToolbarIcon("font-back")}
            onPressOut={() => setPressedToolbarIcon(null)}
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.16)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.24)",
              transform: [{ scale: pressedToolbarIcon === "font-back" ? 1.09 : 1 }],
            }}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </Pressable>
          <Pressable
            onPress={finishFontEditor}
            onPressIn={() => setPressedToolbarIcon("font-done")}
            onPressOut={() => setPressedToolbarIcon(null)}
            style={{
              minWidth: 76,
              height: 42,
              paddingHorizontal: 16,
              borderRadius: 14,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.16)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.24)",
              transform: [{ scale: pressedToolbarIcon === "font-done" ? 1.09 : 1 }],
            }}
          >
            <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>Done</Text>
          </Pressable>
        </View>

        <View
          style={{
            position: "absolute",
            top: 88,
            left: 0,
            right: 0,
            bottom: fontKeyboardHeight > 0 ? fontKeyboardHeight + 76 : 72,
            justifyContent: "center",
          }}
        >
          <View
            style={{
              minHeight: 70,
              maxHeight: 150,
              justifyContent: "center",
              paddingLeft: 58,
              paddingRight: 22,
            }}
          >
            <TextInput
              ref={fontInputRef}
              autoFocus
              showSoftInputOnFocus
              value={caption}
              onChangeText={setCaption}
              multiline
              maxLength={500}
              placeholder="Add to caption..."
              placeholderTextColor="rgba(255,255,255,0.78)"
              textAlignVertical="center"
              selectionColor="#ffffff"
              style={{
                minHeight: 52,
                maxHeight: 140,
                color: textColor,
                fontSize,
                fontFamily: FONT_STYLES.find((f) => f.id === fontStyleId)?.family || "sans-serif",
                fontWeight: FONT_STYLES.find((f) => f.id === fontStyleId)?.weight || "700",
                fontStyle:
                  italicEnabled || FONT_STYLES.find((f) => f.id === fontStyleId)?.italic
                    ? "italic"
                    : "normal",
                textAlign,
                padding: 8,
                borderRadius: 8,
                backgroundColor: textBackgroundEnabled ? "rgba(0,0,0,0.58)" : "transparent",
              }}
            />
          </View>
        </View>

        <View
          {...fontModalPanResponder.panHandlers}
          style={{
            position: "absolute",
            left: 18,
            top: 88,
            bottom: fontKeyboardHeight > 0 ? fontKeyboardHeight + 76 : 72,
            width: 28,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              position: "absolute",
              top: 5,
              bottom: 5,
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            {Array.from({ length: 15 }, (_, i) => {
              const width = 3 + ((14 - i) / 14) * 9;
              return (
                <View
                  key={i}
                  style={{
                    width,
                    height: 3,
                    borderRadius: 3,
                    backgroundColor: "rgba(255,255,255,0.72)",
                  }}
                />
              );
            })}
          </View>
          <View
            style={{
              position: "absolute",
              top: 5 + ((48 - fontSize) / 36) * 166,
              width: 17,
              height: 17,
              marginTop: -8,
              borderRadius: 9,
              backgroundColor: "#fff",
              borderWidth: 1,
              borderColor: "rgba(20,25,38,0.6)",
              elevation: 5,
            }}
          />
        </View>

        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: fontKeyboardHeight > 0 ? fontKeyboardHeight + 10 : 12,
            paddingVertical: 5,
            backgroundColor: "rgba(18,20,25,0.42)",
          }}
        >
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="always"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 8, alignItems: "center", gap: 7 }}
          >
            {FONT_STYLES.map((font) => {
              const active = fontStyleId === font.id;
              return (
                <Pressable
                  key={font.id}
                  onPress={() => {
                    setFontStyleId(font.id);
                    fontInputRef.current?.focus();
                  }}
                  style={{
                    minWidth: 82,
                    height: 42,
                    paddingHorizontal: 9,
                    borderRadius: 9,
                    borderWidth: active ? 0 : 1,
                    borderColor: "rgba(255,255,255,0.22)",
                    backgroundColor: active ? "#fff" : "rgba(25,28,36,0.55)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      color: active ? "#111" : "#fff",
                      fontSize: 15,
                      fontFamily: font.family,
                      fontWeight: font.weight,
                      fontStyle: font.italic ? "italic" : "normal",
                    }}
                  >
                    {font.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
