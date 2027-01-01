import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AnimatedPressable } from "./AnimatedPressable";

export function renderCameraPermission({ isLandscape, fs, requestCameraPermission, closeScreen, errorMessage }) {
  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-black px-8">
      <View
        className="items-center justify-center rounded-full border border-white/10 bg-white/5"
        style={{ width: isLandscape ? 72 : 96, height: isLandscape ? 72 : 96 }}
      >
        <Ionicons name="camera-outline" size={isLandscape ? 32 : 42} color="#fff" />
      </View>
      <Text
        className="mt-5 text-center text-white/90"
        style={{ fontSize: fs(15), lineHeight: fs(24), maxWidth: 320 }}
      >
        {errorMessage || "Allow camera access to use UtaNexa Camera."}
      </Text>
      <AnimatedPressable
        className="mt-6 rounded-full bg-[#168CFF] px-8 py-3.5"
        onPress={requestCameraPermission}
      >
        <Text className="font-bold text-white" style={{ fontSize: fs(16) }}>
          Allow Camera
        </Text>
      </AnimatedPressable>
      <AnimatedPressable className="mt-3 p-3" onPress={closeScreen}>
        <Text className="font-medium text-white/50" style={{ fontSize: fs(14) }}>
          Go Back
        </Text>
      </AnimatedPressable>
    </SafeAreaView>
  );
}
