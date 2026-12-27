import { View, Text, Modal } from "react-native";
import { BlurView } from "expo-blur";

export function renderSavingVideoModal({ savingVideo, savingProgress, type }) {
  return (
    <Modal visible={savingVideo} transparent animationType="fade" onRequestClose={() => {}}>
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <BlurView
          intensity={85}
          tint="dark"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.34)",
          }}
        />
        <View
          style={{
            width: 142,
            height: 142,
            borderRadius: 71,
            backgroundColor: "rgba(10,16,30,0.88)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {Array.from({ length: 48 }, (_, i) => (
            <View
              key={i}
              style={{
                position: "absolute",
                width: 142,
                height: 142,
                alignItems: "center",
                justifyContent: "flex-start",
                transform: [{ rotate: `${i * 7.5}deg` }],
              }}
            >
              <View
                style={{
                  width: 5,
                  height: 12,
                  marginTop: 5,
                  borderRadius: 3,
                  backgroundColor:
                    i < Math.round(savingProgress * 0.48) ? "#4055ff" : "rgba(255,255,255,0.18)",
                }}
              />
            </View>
          ))}
          <Text style={{ color: "#fff", fontSize: 25, fontWeight: "900" }}>{savingProgress}%</Text>
        </View>
        <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700", marginTop: 18 }}>
          Saving {type === "video" ? "video" : "photo"}...
        </Text>
      </View>
    </Modal>
  );
}
