import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Avatar } from "../ui";
import { useCall } from "../../context/CallContext";

const Btn = ({ icon, onPress, active }) => (
  <Pressable
    onPress={onPress}
    hitSlop={6}
    className={`w-10 h-10 rounded-full items-center justify-center border border-white/10 bg-[#151515] active:opacity-70 ${
      active ? "bg-white/15" : ""
    }`}
  >
    <Ionicons name={icon} size={21} color="#f2f2f2" />
  </Pressable>
);

export default function ChatHeader({
  peer,
  name,
  status,
  live,
  online,
  error,
  searchOpen,
  query,
  setQuery,
  setSearchOpen,
  onMenu,
  onCouple,
  onBack,
  onProfile,
  onCallHistory,
}) {
  const { initiateCall } = useCall();
  const [callOptionsVisible, setCallOptionsVisible] = useState(false);

  const startCall = (type) => {
    const numericId = Number(peer?.id ?? peer?.db_id ?? peer?.numeric_id ?? peer?.user_id);
    if (!Number.isFinite(numericId) || numericId <= 0) {
      console.warn("[ChatHeader] invalid peer numeric id", { peer, name });
      Alert.alert("Call failed", "Invalid contact ID. Please reopen the chat and try again.");
      return;
    }

    const target = {
      id: numericId,
      name: name || peer?.name || peer?.username || "User",
      photo: peer?.profile_photo || null,
    };

    setCallOptionsVisible(false);
    initiateCall(target, type);
  };

  if (searchOpen) {
    return (
      <View className="h-[76px] flex-row items-center px-3 border-b border-white/5 bg-black">
        <Btn
          icon="chevron-back"
          onPress={() => {
            setSearchOpen(false);
            setQuery("");
          }}
        />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder={`Search in chat with ${name}`}
          placeholderTextColor="#858585"
          className="flex-1 ml-2 h-11 px-4 rounded-full bg-[#151515] text-white text-[14px]"
        />
        {query ? <Btn icon="close-circle" onPress={() => setQuery("")} /> : null}
      </View>
    );
  }

  return (
    <>
      <View className="relative z-20 w-full h-[76px] flex-row items-center px-3 bg-transparent">
        <View className="mr-2">
          <Btn icon="chevron-back" onPress={onBack} />
        </View>

        <Pressable
          onPress={onProfile}
          className="flex-1 min-w-0 h-12 flex-row items-center px-2.5 rounded-full border border-white/10 bg-[#151515] active:opacity-80"
        >
          <View>
            <Avatar uri={peer?.profile_photo} name={name} size={36} />
            <View
              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#151515] ${
                online && !error ? "bg-[#43d9a3]" : "bg-[#626262]"
              }`}
            />
          </View>
          <View className="ml-2.5 flex-1">
            <Text className="text-white text-[14px] font-bold" numberOfLines={1}>
              {name}
            </Text>
            <Text
              className={`text-[11px] mt-0.5 ${
                live ? "text-[#43d9a3] font-medium" : "text-[#a0a0a0]"
              }`}
              numberOfLines={1}
            >
              {status}
            </Text>
          </View>
        </Pressable>

        <View className="ml-2">
          <Btn icon="videocam-outline" onPress={() => setCallOptionsVisible(true)} />
        </View>

        <View className="ml-2">
          <Btn icon="heart-circle-outline" onPress={onCouple} />
        </View>

        <View className="ml-2">
          <Btn icon="ellipsis-vertical" onPress={onMenu} />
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
              paddingVertical: 12,
              borderRadius: 18,
              backgroundColor: "rgba(32,33,38,0.88)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.07)",
              elevation: 18,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>
                Start a call
              </Text>

              <Pressable
                onPress={() => {
                  setCallOptionsVisible(false);
                  onCallHistory?.();
                }}
                hitSlop={8}
                style={{
                  marginLeft: "auto",
                  marginRight: 14,
                  paddingVertical: 5,
                  paddingHorizontal: 9,
                  borderRadius: 8,
                  backgroundColor: "rgba(255,255,255,0.09)",
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <Ionicons name="time-outline" size={15} color="#FFFFFF" />
                <Text
                  style={{
                    color: "#FFFFFF",
                    fontSize: 12,
                    fontWeight: "600",
                    marginLeft: 5,
                  }}
                >
                  Call History
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setCallOptionsVisible(false)}
                hitSlop={10}
                style={{ padding: 3 }}
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.10)" }} />

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingTop: 12,
                paddingBottom: 8,
              }}
            >
              <Pressable
                onPress={() => startCall("audio")}
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 4,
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
                  paddingVertical: 4,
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
