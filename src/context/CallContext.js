// src/context/CallContext.js
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
} from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";

import { getChatSocket } from "../lib/socket/socketClient";
import { useAuth } from "./AuthContext";
import { useWebRTC } from "../lib/webrtc/useWebRTC";

import IncomingCallModal from "../components/call/IncomingCallModal";
import CallScreen from "../screens/detail/CallScreen";

const CallCtx = createContext(null);
export const useCall = () => useContext(CallCtx);

export function CallProvider({ children }) {
  const { user } = useAuth();

  const socket = useMemo(() => {
    try {
      return getChatSocket();
    } catch (error) {
      console.error("❌ Failed to get chat socket:", error);
      return null;
    }
  }, [user?.id]);

  // Auto-connect socket on login so receiver can get call:incoming
  useEffect(() => {
    if (!user) return;

    const s = socket || getChatSocket();
    if (!s) return;

    if (!s.connected) {
      console.log("[CallContext] auto-connecting socket for incoming calls…");
      s.connect();
    }

    const onConnect = () => {
      console.log("[CallContext] socket connected for calls:", s.id);
    };

    const onDisconnect = (reason) => {
      console.log("[CallContext] socket disconnected:", reason);
      if (user && reason !== "io client disconnect") {
        setTimeout(() => {
          const latest = getChatSocket();
          if (latest && !latest.connected) {
            console.log("[CallContext] reconnecting socket…");
            latest.connect();
          }
        }, 1500);
      }
    };

    const onConnectError = (err) => {
      console.warn("[CallContext] connect_error:", err?.message || err);
    };

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.on("connect_error", onConnectError);

    return () => {
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.off("connect_error", onConnectError);
    };
  }, [user?.id, socket]);

  const rtc = useWebRTC(socket, user);
  const value = useMemo(() => ({ ...rtc }), [rtc]);

  return (
    <CallCtx.Provider value={value}>
      <View style={styles.root}>
        {children}

        {rtc.callState === "ringing" && rtc.isIncoming && (
          <IncomingCallModal
            peer={rtc.peer}
            callType={rtc.callType}
            onAccept={rtc.acceptCall}
            onReject={rtc.rejectCall}
          />
        )}

        {(rtc.callState === "calling" ||
          rtc.callState === "connecting" ||
          rtc.callState === "connected") && <CallScreen rtc={rtc} />}

        {/* Show call errors even when callState resets to idle */}
        {rtc.error ? (
          <View style={styles.errorWrap} pointerEvents="box-none">
            <View style={styles.errorCard}>
              <Text style={styles.errorText}>{rtc.error}</Text>
              <Pressable
                style={styles.errorBtn}
                onPress={() => rtc.clearError?.()}
              >
                <Text style={styles.errorBtnText}>OK</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </CallCtx.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  errorWrap: {
    position: "absolute",
    top: 80,
    left: 16,
    right: 16,
    zIndex: 9999,
    elevation: 9999,
  },
  errorCard: {
    backgroundColor: "#3a1218",
    borderWidth: 1,
    borderColor: "#ff6b6b",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  errorText: { color: "#ffd6d6", flex: 1, fontSize: 13, fontWeight: "600" },
  errorBtn: {
    backgroundColor: "#ff6b6b",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginLeft: 10,
  },
  errorBtnText: { color: "#fff", fontWeight: "800", fontSize: 12 },
});