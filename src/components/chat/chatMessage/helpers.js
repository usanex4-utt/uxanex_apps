import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Avatar } from "../../ui";

// =====================================================
// BLACK + GRAY CHAT THEME
// =====================================================
export const COLORS = {
  background: "#080c16",
  outgoing: "#1F68D2",
  incoming: "#101B2C",
  incomingBorder: "#263D5C",
  outgoingBorder: "#397FE0",
  white: "#FFFFFF",
  text: "#F2F5FA",
  muted: "#A0AEC0",
  accent: "#60A5FA",
  read: "#53BDEB",
};

// =====================================================
// CHAT HEADER
// =====================================================
export const Header = ({ peer, name }) => (
  <View className="items-center pt-20 pb-5">
    <View
      className="p-1 rounded-full"
      style={{
        borderWidth: 1,
        borderColor: "#383838",
        backgroundColor: "#171717",
      }}
    >
      <Avatar uri={peer?.profile_photo} name={name} size={72} />
    </View>

    <Text className="text-white text-[18px] font-extrabold mt-3">{name}</Text>

    {peer?.username ? (
      <Text className="text-[#999999] text-[12px] mt-0.5">@{peer.username}</Text>
    ) : null}

    <View
      className="flex-row items-center mt-4 px-3.5 py-1.5 rounded-full"
      style={{
        backgroundColor: "#191919",
        borderWidth: 1,
        borderColor: "#333333",
      }}
    >
      <Ionicons name="lock-closed" size={11} color="#BDBDBD" />

      <Text className="text-[#AAAAAA] text-[11px] ml-1.5">
        Your private conversation starts here
      </Text>
    </View>
  </View>
);

// =====================================================
// DATE SEPARATOR
// =====================================================
export const DateSeparator = ({ label }) => (
  <View className="items-center py-3">
    <Text
      className="text-[11px] font-medium px-4 py-1 rounded-full overflow-hidden"
      style={{
        color: "#AAAAAA",
        backgroundColor: "#191919",
        borderWidth: 1,
        borderColor: "#333333",
      }}
    >
      {label}
    </Text>
  </View>
);

// =====================================================
// TYPING INDICATOR
// =====================================================
export const TypingIndicator = () => (
  <View className="px-4 pb-1.5">
    <View
      className="self-start flex-row items-center px-3 py-1.5 rounded-full"
      style={{
        backgroundColor: "#191919",
        borderWidth: 1,
        borderColor: "#333333",
      }}
    >
      <View className="flex-row gap-1">
        <View className="w-1.5 h-1.5 rounded-full bg-[#CCCCCC]" />
        <View className="w-1.5 h-1.5 rounded-full bg-[#999999]" />
        <View className="w-1.5 h-1.5 rounded-full bg-[#666666]" />
      </View>

      <Text className="text-[#AAAAAA] text-[11px] ml-2">typing</Text>
    </View>
  </View>
);

export const getCallEvent = (content) => {
  if (typeof content !== "string") return null;

  const value = content.trim();

  if (!value.startsWith('{"type":"call_event"')) return null;

  try {
    const parsed = JSON.parse(value);

    return parsed?.type === "call_event" ? parsed : null;
  } catch {
    return null;
  }
};
