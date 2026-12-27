import { View, Text, Pressable, ScrollView, Modal } from "react-native";

export function renderStickerModalOpenModal({
  stickerModalOpen,
  setStickerModalOpen,
  setSelectedSticker,
  setStickerSize,
  stickerSizeRef,
  setShowFontSizeControl,
  stickerPositionRef,
  setStickerPosition,
}) {
  return (
    <Modal
      visible={stickerModalOpen}
      transparent
      animationType="slide"
      onRequestClose={() => setStickerModalOpen(false)}
    >
      <Pressable
        onPress={() => setStickerModalOpen(false)}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.58)", justifyContent: "flex-end" }}
      >
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: "#171b24",
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingTop: 14,
            paddingHorizontal: 18,
            paddingBottom: 28,
            maxHeight: "62%",
          }}
        >
          <View
            style={{
              width: 42,
              height: 4,
              borderRadius: 3,
              backgroundColor: "#667085",
              alignSelf: "center",
              marginBottom: 14,
            }}
          />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>Stickers</Text>
            <Pressable
              onPress={() => {
                setSelectedSticker("");
                setStickerModalOpen(false);
              }}
            >
              <Text style={{ color: "#aeb8ca", fontSize: 13 }}>Remove sticker</Text>
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View
              style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}
            >
              {[
                "❤️",
                "🧡",
                "💛",
                "💚",
                "💙",
                "💜",
                "🖤",
                "🤍",
                "💖",
                "💗",
                "💓",
                "💕",
                "💞",
                "💘",
                "💝",
                "🔥",
                "✨",
                "⭐",
                "🌟",
                "💫",
                "🎉",
                "🎊",
                "🎈",
                "🎂",
                "🥳",
                "😍",
                "🥰",
                "😘",
                "😎",
                "😂",
                "🤣",
                "😊",
                "😉",
                "😭",
                "🥹",
                "😮",
                "🤩",
                "🤗",
                "😇",
                "🙏",
                "👏",
                "👍",
                "👎",
                "💯",
                "💪",
                "🌈",
                "☀️",
                "🌙",
                "🦋",
                "🌸",
                "🌹",
                "🌻",
                "🍀",
                "🍓",
                "🍒",
                "🍕",
                "☕",
                "🐻",
                "🐼",
                "🐱",
                "🐶",
                "👑",
                "💎",
                "🎵",
                "🎧",
                "🚀",
                "✈️",
                "🏆",
                "⚽",
                "🎮",
                "📸",
              ].map((sticker, index) => (
                <Pressable
                  key={index}
                  onPress={() => {
                    setSelectedSticker(sticker);
                    setStickerSize(60);
                    stickerSizeRef.current = 60;
                    setShowFontSizeControl(false);
                    stickerPositionRef.current = { x: 0.5, y: 0.35 };
                    setStickerPosition({ x: 0.5, y: 0.35 });
                    setStickerModalOpen(false);
                  }}
                  style={{
                    width: "13.5%",
                    aspectRatio: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 8,
                  }}
                >
                  <Text style={{ fontSize: 27 }}>{sticker}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
