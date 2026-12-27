import { Text, Pressable, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function renderTypeMenuOpenModal({ typeMenuOpen, setTypeMenuOpen, setType, pickMedia }) {
  return (
    <Modal
      visible={typeMenuOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setTypeMenuOpen(false)}
    >
      <Pressable
        onPress={() => setTypeMenuOpen(false)}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.58)",
          justifyContent: "flex-start",
          alignItems: "flex-end",
          paddingTop: 78,
          paddingRight: 16,
        }}
      >
        <Pressable
          onPress={() => {}}
          style={{
            width: 210,
            backgroundColor: "#17213b",
            borderRadius: 18,
            padding: 10,
            borderWidth: 1,
            borderColor: "#34415c",
          }}
        >
          {[
            ["text", "Aa", "Text"],
            ["image", "image-outline", "Photo"],
            ["video", "videocam-outline", "Video"],
            ["gif", "film-outline", "GIF"],
            ["countdown", "timer-outline", "Countdown"],
            ["emoji_slider", "happy-outline", "Emoji"],
          ].map(([key, icon, label]) => (
            <Pressable
              key={key}
              onPress={() => {
                setTypeMenuOpen(false);
                if (key === "image" || key === "video") {
                  setType(key);
                  pickMedia(key);
                } else setType(key);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingVertical: 12,
                paddingHorizontal: 10,
                borderRadius: 11,
              }}
            >
              {key === "text" ? (
                <Text style={{ color: "#fff", fontSize: 21, fontWeight: "700", width: 30 }}>
                  Aa
                </Text>
              ) : (
                <Ionicons name={icon} size={22} color="#fff" style={{ width: 30 }} />
              )}
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600", marginLeft: 8 }}>
                {label}
              </Text>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
