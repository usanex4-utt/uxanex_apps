import { View, Text, Pressable, ScrollView, Image, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function renderGifGalleryOpenModal({
  gifGalleryOpen,
  setGifGalleryOpen,
  gifGalleryAssets,
  chooseGalleryGif,
}) {
  return (
    <Modal
      visible={gifGalleryOpen}
      transparent
      animationType="slide"
      onRequestClose={() => setGifGalleryOpen(false)}
    >
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "flex-end" }}>
        <View
          style={{
            maxHeight: "76%",
            minHeight: 300,
            paddingTop: 16,
            paddingHorizontal: 16,
            paddingBottom: 26,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            backgroundColor: "rgba(24,29,40,0.97)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.22)",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
            }}
          >
            <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>GIF Gallery</Text>
            <Pressable
              onPress={() => setGifGalleryOpen(false)}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: "rgba(255,255,255,0.13)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="close" size={22} color="#fff" />
            </Pressable>
          </View>
          {gifGalleryAssets.length ? (
            <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
              {gifGalleryAssets.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => chooseGalleryGif(item)}
                  style={{
                    width: "31.5%",
                    aspectRatio: 1,
                    borderRadius: 12,
                    overflow: "hidden",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.25)",
                  }}
                >
                  <Image
                    source={{ uri: item.uri }}
                    style={{ width: "100%", height: "100%" }}
                    resizeMode="cover"
                  />
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View
              style={{ flex: 1, minHeight: 210, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="film-outline" size={42} color="#b8c3d8" />
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700", marginTop: 12 }}>
                No GIFs found
              </Text>
              <Text style={{ color: "#aab4c5", fontSize: 12, marginTop: 5, textAlign: "center" }}>
                Only GIF files from your recent Gallery are shown here.
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
