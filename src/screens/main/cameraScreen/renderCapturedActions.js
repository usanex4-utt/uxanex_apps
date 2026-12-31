import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AnimatedPressable } from "./AnimatedPressable";

export function renderCapturedActions({ fs, setCaptured, applyCapture, capturedType }) {
  return (
    <>
      <Text className="mb-3.5 text-center font-bold text-white" style={{ fontSize: fs(13) }}>
        Your capture is ready
      </Text>
      <View className="flex-row flex-wrap items-center justify-center gap-2.5">
        <AnimatedPressable
          className="flex-row items-center gap-1.5 rounded-full bg-[#30343a] px-4 py-3"
          onPress={() => setCaptured(null)}
        >
          <Ionicons name="refresh" size={16} color="#fff" />
          <Text className="font-extrabold text-white" style={{ fontSize: fs(13) }}>
            Retake
          </Text>
        </AnimatedPressable>

        <AnimatedPressable
          className="flex-row items-center gap-1.5 rounded-full bg-[#168CFF] px-4 py-3"
          onPress={() => applyCapture("moment")}
        >
          <Ionicons name="add-circle-outline" size={16} color="#fff" />
          <Text className="font-extrabold text-white" style={{ fontSize: fs(13) }}>
            Moment
          </Text>
        </AnimatedPressable>

        {capturedType === "image" && (
          <AnimatedPressable
            className="flex-row items-center gap-1.5 rounded-full bg-[#168CFF] px-4 py-3"
            onPress={() => applyCapture("post")}
          >
            <Ionicons name="image-outline" size={16} color="#fff" />
            <Text className="font-extrabold text-white" style={{ fontSize: fs(13) }}>
              Post
            </Text>
          </AnimatedPressable>
        )}

        {capturedType === "video" && (
          <AnimatedPressable
            className="flex-row items-center gap-1.5 rounded-full bg-[#168CFF] px-4 py-3"
            onPress={() => applyCapture("reel")}
          >
            <Ionicons name="play-circle-outline" size={16} color="#fff" />
            <Text className="font-extrabold text-white" style={{ fontSize: fs(13) }}>
              Reel
            </Text>
          </AnimatedPressable>
        )}
      </View>
    </>
  );
}
