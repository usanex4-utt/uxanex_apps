import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "./helpers";

export function renderCallEventMessage({ isCallEvent, callEvent, isMine }) {
  return isCallEvent
    ? (() => {
        const status = String(callEvent.status || "").toLowerCase();
        const callType = callEvent.call_type === "video" ? "video" : "audio";

        const missed = ["missed", "no_answer", "timeout", "rejected"].includes(status);

        const completed = status === "completed";

        const iconName = missed
          ? "phone-missed"
          : callType === "video"
            ? "videocam-outline"
            : "call-outline";

        const iconColor = missed ? "#FF6B6B" : isMine ? "#8BC5FF" : "#43D9A3";

        let title = "Call";

        if (missed) {
          title = isMine ? "Call not answered" : "Missed call";
        } else if (status === "rejected") {
          title = isMine ? "Call declined" : "Declined call";
        } else if (status === "cancelled") {
          title = isMine ? "Outgoing call" : "Incoming call";
        } else if (completed) {
          title = isMine ? "Outgoing call" : "Incoming call";
        } else if (status === "failed") {
          title = "Call failed";
        }

        const duration = Math.max(0, Number(callEvent.duration) || 0);

        const durationText = completed
          ? `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`
          : missed
            ? "Tap to call back"
            : status === "cancelled"
              ? "Cancelled"
              : status === "rejected"
                ? "Declined"
                : "Call";

        return (
          <View
            className="flex-row items-center"
            style={{
              minWidth: 205,
              paddingVertical: 5,
              paddingHorizontal: 2,
            }}
          >
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: `${iconColor}20`,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 11,
              }}
            >
              <Ionicons name={iconName} size={22} color={iconColor} />
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: COLORS.white,
                  fontSize: 14,
                  fontWeight: "700",
                }}
              >
                {title}
              </Text>

              <Text
                style={{
                  color: "#C0CAD8",
                  fontSize: 11,
                  marginTop: 3,
                }}
              >
                {callType === "video" ? "Video call" : "Voice call"}
                {" · "}
                {durationText}
              </Text>
            </View>
          </View>
        );
      })()
    : null;
}
