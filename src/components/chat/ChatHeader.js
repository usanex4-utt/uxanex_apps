// // src/components/chat/ChatHeader.js
// import React from "react";
// import { View, Text, TextInput, Pressable } from "react-native";
// import { Ionicons } from "@expo/vector-icons";
// import { Avatar } from "../ui";
// import { useCall } from "../../context/CallContext";

// const Btn = ({ icon, onPress, active }) => (
//   <Pressable
//     onPress={onPress}
//     hitSlop={6}
//     className={`w-10 h-10 rounded-full items-center justify-center border border-white/10 bg-[#151515] active:opacity-70 ${active ? "bg-white/15" : ""}`}
//   >
//     <Ionicons name={icon} size={21} color="#f2f2f2" />
//   </Pressable>
// );

// export default function ChatHeader({
//   peer,
//   name,
//   status,
//   live,
//   online,
//   error,
//   searchOpen,
//   query,
//   setQuery,
//   setSearchOpen,
//   onMenu,
//   onCouple,
//   onBack,
//   onProfile,
// }) {
//   const { initiateCall } = useCall();
//  const call = useCall();
//   console.log("🎯 ChatHeader useCall:", call ? {
//     hasInitiate: typeof call.initiateCall,
//     callState: call.callState,
//   } : "NULL/UNDEFINED");
//   // peerForCall.id MUST be the numeric DB id (same one chat:send uses as receiverId).
//   const peerForCall = {
//     id: Number(peer?.id ?? peer?.user_id),
//     name: peer?.name || peer?.username || name,
//     photo: peer?.profile_photo,
//   };

//   if (searchOpen) {
//     return (
//       <View className="h-[76px] flex-row items-center px-3 border-b border-white/5 bg-black">
//         <Btn icon="chevron-back" onPress={() => { setSearchOpen(false); setQuery(""); }} />
//         <TextInput
//           autoFocus
//           value={query}
//           onChangeText={setQuery}
//           placeholder={`Search in chat with ${name}`}
//           placeholderTextColor="#858585"
//           className="flex-1 ml-2 h-11 px-4 rounded-full bg-[#151515] text-white text-[14px]"
//         />
//         {query ? <Btn icon="close-circle" onPress={() => setQuery("")} /> : null}
//       </View>
//     );
//   }

//   return (
//     <View className="absolute top-0 left-0 right-0 z-50 h-[76px] flex-row items-center px-3 bg-transparent">
//       {/* Back button: its own rounded capsule */}
//       <View className="mr-2">
//         <Btn icon="chevron-back" onPress={onBack} />
//       </View>

//       {/* Profile, name and presence: one separate rounded capsule */}
//       <Pressable
//         onPress={onProfile}
//         className="flex-1 min-w-0 h-12 flex-row items-center px-2.5 rounded-full border border-white/10 bg-[#151515] active:opacity-80"
//       >
//         <View>
//           <Avatar uri={peer.profile_photo} name={name} size={36} />
//           <View className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#151515] ${online && !error ? "bg-[#43d9a3]" : "bg-[#626262]"}`} />
//         </View>
//         <View className="ml-2.5 flex-1">
//           <Text className="text-white text-[14px] font-bold" numberOfLines={1}>{name}</Text>
//           <Text className={`text-[11px] mt-0.5 ${live ? "text-[#43d9a3] font-medium" : "text-[#a0a0a0]"}`} numberOfLines={1}>{status}</Text>
//         </View>
//       </Pressable>

//       {/* Couple shortcut: its own rounded capsule */}
//       <View className="ml-2">
//         <Btn icon="heart-circle-outline" onPress={onCouple} />
//       </View>

//       {/* Voice call: its own rounded capsule */}
//       <View className="ml-2">
//         <Btn icon="call-outline" onPress={() => initiateCall(peerForCall, "audio")} />
//       </View>

//       {/* Video call: its own rounded capsule */}
//       <View className="ml-2">
//         <Btn icon="videocam-outline" onPress={() => initiateCall(peerForCall, "video")} />
//       </View>

//       {/* More menu: its own rounded capsule */}
//       <View className="ml-2">
//         <Btn icon="ellipsis-vertical" onPress={onMenu} />
//       </View>
//     </View>
//   );
// }
// src/components/chat/ChatHeader.js
import React from "react";
import { View, Text, TextInput, Pressable, Alert } from "react-native";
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
}) {
  const { initiateCall } = useCall();

  const startCall = (type) => {
    const numericId = Number(peer?.id ?? peer?.db_id);
    if (!Number.isFinite(numericId) || numericId <= 0) {
      console.warn("[ChatHeader] invalid peer numeric id", { peer, name });
      Alert.alert(
        "Call failed",
        "Invalid contact ID. Please reopen the chat and try again."
      );
      return;
    }

    const target = {
      id: numericId,
      name: name || peer?.name || peer?.username || "User",
      photo: peer?.profile_photo || null,
    };

    console.log("[ChatHeader] startCall", { type, target });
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
    <View className="absolute top-0 left-0 right-0 z-50 h-[76px] flex-row items-center px-3 bg-transparent">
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
        <Btn icon="call-outline" onPress={() => startCall("audio")} />
      </View>

      <View className="ml-2">
        <Btn icon="videocam-outline" onPress={() => startCall("video")} />
      </View>

      <View className="ml-2">
        <Btn icon="heart-circle-outline" onPress={onCouple} />
      </View>

      <View className="ml-2">
        <Btn icon="ellipsis-vertical" onPress={onMenu} />
      </View>
    </View>
  );
}