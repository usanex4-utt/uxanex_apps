
// src/context/CallContext.js

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useCallback,
} from "react";

import {
  View,
  Text,
  Pressable,
} from "react-native";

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
      console.error(
        "[CallContext] Failed to get chat socket:",
        error
      );
      return null;
    }
  }, [user?.id]);

  // =========================================================
  // AUTO CONNECT SOCKET
  // =========================================================

  useEffect(() => {
    if (!user || !socket) return;

    const s = socket;

    if (!s.connected) {
      console.log(
        "[CallContext] Auto-connecting socket for incoming calls..."
      );
      s.connect();
    }

    let reconnectTimer = null;

    const onConnect = () => {
      console.log(
        "[CallContext] Socket connected for calls:",
        s.id
      );
    };

    const onDisconnect = (reason) => {
      console.log(
        "[CallContext] Socket disconnected:",
        reason
      );

      if (reason !== "io client disconnect") {
        reconnectTimer = setTimeout(() => {
          const latest = getChatSocket();

          if (latest && !latest.connected) {
            console.log("[CallContext] Reconnecting socket...");
            latest.connect();
          }
        }, 1500);
      }
    };

    const onConnectError = (err) => {
      console.warn(
        "[CallContext] connect_error:",
        err?.message || err
      );
    };

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.on("connect_error", onConnectError);

    return () => {
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.off("connect_error", onConnectError);

      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
    };
  }, [user?.id, socket]);

  // =========================================================
  // WEBRTC
  // =========================================================

  const rtc = useWebRTC(socket, user);
  // =========================================================
  // CALL TIMEOUT LISTENER
  // =========================================================

  useEffect(() => {
    if (!socket) return;

    const onCallTimeout = (payload = {}) => {
      const peerId = Number(payload.from);

      if (
        !Number.isSafeInteger(peerId) ||
        peerId <= 0
      ) {
        return;
      }

      const currentPeerId = Number(rtc.peer?.id);

      if (
        !Number.isSafeInteger(currentPeerId) ||
        currentPeerId !== peerId
      ) {
        return;
      }

      const isRingingCall =
        rtc.callState === "calling" ||
        rtc.callState === "ringing";

      if (!isRingingCall) return;

      console.log(
        "[CallContext] Call timeout received:",
        peerId
      );

      // Server already cleared the call.
      // false = do not emit call:end again.
      rtc.endCall?.(false);
    };

    socket.on("call:timeout", onCallTimeout);

    return () => {
      socket.off("call:timeout", onCallTimeout);
    };
  }, [
    socket,
    rtc.callState,
    rtc.peer?.id,
    rtc.endCall,
  ]);


  // =========================================================
  // CALL HISTORY
  // =========================================================

  const getCallHistory = useCallback(
    (limit = 100) =>
      new Promise((resolve, reject) => {
        if (!socket?.connected) {
          reject(new Error("Chat socket is not connected."));
          return;
        }

        socket.timeout(15000).emit(
          "call:history",
          { limit },
          (error, response) => {
            if (error) {
              reject(new Error("Call history request timed out."));
              return;
            }

            if (response?.status !== "ok") {
              reject(
                new Error(
                  response?.message || "Could not load call history."
                )
              );
              return;
            }

            resolve(Array.isArray(response.items) ? response.items : []);
          }
        );
      }),
    [socket]
  );
  // =========================================================
  // CONTEXT VALUE
  // =========================================================
  const value = useMemo(
    () => ({
      ...rtc,
      getCallHistory,
    }),
    [rtc, getCallHistory]
  );

  // =========================================================
  // UI
  // =========================================================

  return (
    <CallCtx.Provider value={value}>
      <View className="flex-1">
        {children}

        {/* Incoming Call */}
        {rtc.callState === "ringing" &&
          rtc.isIncoming && (
            <IncomingCallModal
              peer={rtc.peer}
              callType={rtc.callType}
              onAccept={rtc.acceptCall}
              onReject={rtc.rejectCall}
            />
          )}

        {/* Active / Outgoing Call */}
        {(
          rtc.callState === "calling" ||
          rtc.callState === "connecting" ||
          rtc.callState === "connected"
        ) && (
            <CallScreen rtc={rtc} />
          )}

        {/* Call Errors */}
        {rtc.error ? (
          <View
            className="absolute top-20 left-4 right-4 z-[9999] elevation-[9999]"
            pointerEvents="box-none"
          >
            <View className="flex-row items-center rounded-2xl border border-[#ff6b6b] bg-[#3a1218] p-3.5">
              <Text className="flex-1 text-[13px] font-semibold text-[#ffd6d6]">
                {rtc.error}
              </Text>

              <Pressable
                className="ml-2.5 rounded-xl bg-[#ff6b6b] px-3 py-1.5 active:opacity-70"
                onPress={() => rtc.clearError?.()}
              >
                <Text className="text-xs font-extrabold text-white">
                  OK
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </CallCtx.Provider>
  );
}
