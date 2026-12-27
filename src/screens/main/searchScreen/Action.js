import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { status } from "./helpers";

/* =====================================================
   ACTION BUTTON
===================================================== */
export const Action = ({ u, onConnect, onAccept, onCancel, onMessage }) => {
  const s = status(u);

  if (s === "self") return null;

  if (s === "connected") {
    return (
      <Pressable
        onPress={() => onMessage(u)}
        className="flex-row items-center h-9 pl-2.5 pr-3.5 rounded-full bg-[#3bb273]/12 border border-[#3bb273]/35 active:opacity-80"
      >
        <View className="w-5 h-5 rounded-full bg-[#3bb273] items-center justify-center">
          <Ionicons name="chatbubble-ellipses" size={12} color="#fff" />
        </View>

        <Text className="text-[#5fdc9d] text-[12px] font-bold ml-1.5">Message</Text>
      </Pressable>
    );
  }

  if (s === "pending_sent") {
    return (
      <Pressable
        onPress={() => onCancel(u)}
        className="min-w-[96px] h-9 px-3.5 rounded-2xl bg-[#0a0e15] border border-white/10 flex-row items-center justify-center active:opacity-70"
      >
        <Ionicons name="time-outline" size={14} color="#7e8795" />

        <Text className="text-[#7e8795] text-[12px] font-bold ml-1.5">Requested</Text>
      </Pressable>
    );
  }

  const accept = s === "pending_received";

  return (
    <View className={`rounded-2xl pb-[3px] ${accept ? "bg-[#1f8a5b]" : "bg-[#1b4fb8]"}`}>
      <Pressable
        onPress={() => (accept ? onAccept(u) : onConnect(u))}
        className={`min-w-[96px] h-9 px-3.5 rounded-2xl border-t border-white/30 flex-row items-center justify-center active:opacity-80 ${
          accept ? "bg-[#3bb273]" : "bg-[#2f7cff]"
        }`}
      >
        <Ionicons name={accept ? "checkmark" : "person-add"} size={14} color="#fff" />

        <Text className="text-white text-[13px] font-bold ml-1.5">
          {accept ? "Accept" : "Connect"}
        </Text>
      </Pressable>
    </View>
  );
};
