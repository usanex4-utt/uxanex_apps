import { Platform } from "react-native";

// Native speech recognition is not available on web.
export let ExpoSpeechRecognitionModule = null;
export let useSpeechRecognitionEvent = () => {};

if (Platform.OS !== "web") {
  const mod = require("expo-speech-recognition");
  ExpoSpeechRecognitionModule = mod.ExpoSpeechRecognitionModule;
  useSpeechRecognitionEvent = mod.useSpeechRecognitionEvent;
}
