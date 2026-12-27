import { useState } from "react";
import { View, Text, Pressable, Modal, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Avatar } from "../ui";
import { parseTime } from "../chat/chatUtils";
import { useCall } from "../../context/CallContext";

const HeaderButton = ({ icon, onPress }) => (
  <Pressable
    onPress={onPress}
    hitSlop={6}
    className="w-10 h-10 rounded-full items-center justify-center border border-white/15 bg-[#251925]/80 active:opacity-70"
  >
    <Ionicons name={icon} size={21} color="#f2f2f2" />
  </Pressable>
);

export default function CoupleHeader({
  partner,
  onBack,
  conn,
  typing,
  online,
  lastSeen,
  mood,
  accent,
}) {
  const { initiateCall } = useCall();
  const [callOptionsVisible, setCallOptionsVisible] = useState(false);
  const live = conn === "open" && (online || typing);
  const status =
    conn === "denied"
      ? "Unavailable"
      : conn !== "open"
        ? conn === "connecting"
          ? "Connecting…"
          : "Reconnecting…"
        : typing
          ? "typing…"
          : online
            ? "Online"
            : (() => {
                const d = parseTime(lastSeen);
                if (!d) return "Couple chat";
                const hour = d.getHours();
                const hour12 = hour % 12 || 12;
                const minute = String(d.getMinutes()).padStart(2, "0");
                const period = hour >= 12 ? "PM" : "AM";
                return `Last seen ${d.toLocaleDateString([], { day: "numeric", month: "short" })} ${hour12}:${minute} ${period}`;
              })();

  const name = partner?.name || partner?.full_name || partner?.username || "Partner";

  const startCall = (type) => {
    const numericId = Number(
      partner?.id ?? partner?.db_id ?? partner?.numeric_id ?? partner?.user_id,
    );
    if (!Number.isFinite(numericId) || numericId <= 0) {
      setCallOptionsVisible(false);
      Alert.alert("Call failed", "Invalid contact ID. Please reopen Couple Chat and try again.");
      return;
    }
    const target = {
      id: numericId,
      name,
      photo: partner?.profile_photo || null,
    };
    setCallOptionsVisible(false);
    initiateCall(target, type);
  };

  return (
    <>
      <View
        className="relative z-20 w-full h-[76px] flex-row items-center px-3"
        style={{ backgroundColor: "#241522", overflow: "hidden" }}
      >
        {/* Soft pink, green and yellow smoke layers behind the header controls */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 190,
            height: 130,
            borderRadius: 100,
            left: -55,
            top: -48,
            backgroundColor: "#ff69b4",
            opacity: 0.42,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 190,
            height: 130,
            borderRadius: 100,
            right: -48,
            top: -42,
            backgroundColor: "#ffd34f",
            opacity: 0.38,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 160,
            height: 105,
            borderRadius: 90,
            left: "35%",
            top: -42,
            backgroundColor: "#62d69a",
            opacity: 0.25,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 150,
            height: 90,
            borderRadius: 80,
            left: "38%",
            bottom: -62,
            backgroundColor: "#ff9bca",
            opacity: 0.2,
          }}
        />

        <View className="mr-2">
          <HeaderButton icon="chevron-back" onPress={onBack} />
        </View>

        <View className="flex-1 min-w-0 h-12 flex-row items-center px-2.5 rounded-full border border-white/20 bg-[#251925]/65">
          <View>
            <Avatar uri={partner?.profile_photo} name={name} size={36} />
            <View
              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#251925] ${live ? "bg-[#43d9a3]" : "bg-[#626262]"}`}
            />
          </View>
          <View className="ml-2.5 flex-1">
            <Text className="text-white text-[14px] font-bold" numberOfLines={1}>
              {name}
            </Text>
            <Text
              className={`text-[11px] mt-0.5 ${live ? "text-[#43d9a3] font-medium" : "text-[#e0d5df]"}`}
              numberOfLines={1}
            >
              {status}
            </Text>
          </View>
        </View>

        <View className="ml-2">
          <HeaderButton icon="videocam-outline" onPress={() => setCallOptionsVisible(true)} />
        </View>
        <View className="ml-2">
          <View className="w-10 h-10 rounded-full items-center justify-center border border-white/15 bg-[#251925]/80">
            <Text className="text-[15px] font-semibold" style={{ color: "#f2f2f2" }}>
              {mood?.[1] || "♡"}
            </Text>
          </View>
        </View>
      </View>

      <Modal
        visible={callOptionsVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setCallOptionsVisible(false)}
      >
        <Pressable
          onPress={() => setCallOptionsVisible(false)}
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 28,
            backgroundColor: "rgba(0,0,0,0.38)",
          }}
        >
          <Pressable
            onPress={() => {}}
            style={{
              width: "100%",
              maxWidth: 360,
              paddingHorizontal: 16,
              paddingVertical: 14,
              borderRadius: 18,
              backgroundColor: "rgba(32,33,38,0.92)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.09)",
              elevation: 18,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
              <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>
                Start a call
              </Text>
              <Pressable
                onPress={() => setCallOptionsVisible(false)}
                hitSlop={10}
                style={{ marginLeft: "auto", padding: 3 }}
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </Pressable>
            </View>
            <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.10)" }} />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingTop: 14,
                paddingBottom: 6,
              }}
            >
              <Pressable
                onPress={() => startCall("audio")}
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 5,
                }}
                accessibilityRole="button"
                accessibilityLabel="Voice Call"
              >
                <Ionicons name="call-outline" size={27} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "600", marginTop: 5 }}>
                  Voice Call
                </Text>
              </Pressable>
              <View style={{ width: 1, height: 42, backgroundColor: "rgba(255,255,255,0.12)" }} />
              <Pressable
                onPress={() => startCall("video")}
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 5,
                }}
                accessibilityRole="button"
                accessibilityLabel="Video Call"
              >
                <Ionicons name="videocam-outline" size={27} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "600", marginTop: 5 }}>
                  Video Call
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
