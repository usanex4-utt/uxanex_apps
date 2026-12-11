// src/screens/detail/CallScreen.js
import React, { useEffect } from "react";
import { View, Text, Pressable, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useFocusEffect } from "@react-navigation/native";

import { useAgoraCall } from "../../hooks/useAgoraCall";
import { getChatSocket } from "../../lib/socket/socketClient";

// ✅ FIX: Only load RtcSurfaceView on Native
let RtcSurfaceView = null;
if (Platform.OS !== "web") {
  RtcSurfaceView = require("react-native-agora").RtcSurfaceView;
}

export default function CallScreen({ navigation, route }) {
  const {
    peerUserId,
    peerName,
    mode = "video",
    isIncoming = false,
    channel: incomingChannel,
    myUserId,
  } = route.params || {};

  const socket = getChatSocket();

  const {
    state, error,
    remoteUid,
    micOn, camOn,
    acceptCall, toggleMic, toggleCam, switchCamera, hangup,
  } = useAgoraCall({
    socket,
    meUserId: myUserId,
    peerUserId,
    mode,
    isIncoming,
    channel: incomingChannel,
  });

  useEffect(() => {
    if (state === "ended" || state === "rejected") {
      const t = setTimeout(() => navigation.goBack(), 800);
      return () => clearTimeout(t);
    }
  }, [state, navigation]);

  useFocusEffect(
    React.useCallback(() => {
      return () => { hangup(); };
    }, [hangup])
  );

  const showRemote = remoteUid > 0 && state === "connected";
  const showLocal = camOn && mode === "video";

  return (
    <View className="flex-1 bg-black">
      <StatusBar style="light" />

      <View className="flex-1">
        {showRemote ? (
          Platform.OS === "web" ? (
            <View className="flex-1 items-center justify-center bg-black">
              <Text className="text-white/70 text-[12px] px-6 text-center">
                Video calls are only supported on the mobile app. Please use the Android or iOS app.
              </Text>
            </View>
          ) : (
            <RtcSurfaceView
              canvas={{ uid: remoteUid }}
              style={{ flex: 1, backgroundColor: "#000" }}
            />
          )
        ) : (
          <View className="flex-1 items-center justify-center bg-[#0a0e14]">
            <View className="w-24 h-24 rounded-full bg-brand/20 border border-brand/40 items-center justify-center">
              <Ionicons name="person" size={42} color="#4aa8ff" />
            </View>
            <Text className="text-white text-lg font-bold mt-4">
              {peerName || "Call"}
            </Text>
            <Text className="text-[#8493ab] text-[12px] mt-1.5">
              {state === "calling" && "Calling…"}
              {state === "incoming" && "Incoming call"}
              {state === "connecting" && "Connecting…"}
              {state === "connected" && "Connected"}
              {state === "rejected" && "Call declined"}
              {state === "ended" && "Call ended"}
              {error ? ` · ${error}` : ""}
            </Text>
          </View>
        )}

        {/* Local PiP */}
        {showLocal && state !== "ended" && Platform.OS !== "web" ? (
          <View
            className="absolute right-4 rounded-2xl overflow-hidden border border-white/15 bg-black"
            style={{ top: 56, width: 110, height: 160 }}
          >
            <RtcSurfaceView
              canvas={{ uid: 0 }}
              style={{ flex: 1 }}
            />
          </View>
        ) : null}
      </View>

      {/* Controls */}
      <SafeAreaView className="bg-black/90 border-t border-white/10">
        <View className="py-5 px-6">
          {isIncoming && state === "incoming" ? (
            <View className="flex-row justify-around">
              <CallBtn icon="close" label="Decline" danger onPress={() => hangup()} />
              <CallBtn icon="call" label="Accept" success onPress={acceptCall} />
            </View>
          ) : (
            <View className="flex-row justify-around items-center">
              <CallBtn
                icon={micOn ? "mic" : "mic-off"}
                label={micOn ? "Mute" : "Unmute"}
                onPress={toggleMic}
              />
              {mode === "video" ? (
                <>
                  <CallBtn
                    icon={camOn ? "videocam" : "videocam-off"}
                    label={camOn ? "Cam off" : "Cam on"}
                    onPress={toggleCam}
                  />
                  <CallBtn icon="camera-reverse" label="Flip" onPress={switchCamera} />
                </>
              ) : null}
              <CallBtn icon="call" label="End" danger onPress={() => hangup()} />
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

function CallBtn({ icon, label, onPress, danger, success }) {
  const bg = danger ? "#e5484d" : success ? "#22c55e" : "#1c2634";
  return (
    <Pressable onPress={onPress} className="items-center active:opacity-75">
      <View
        className="w-14 h-14 rounded-full items-center justify-center"
        style={{ backgroundColor: bg }}
      >
        <Ionicons name={icon} size={24} color="#fff" />
      </View>
      <Text className="text-white/80 text-[11px] mt-2">{label}</Text>
    </Pressable>
  );
}