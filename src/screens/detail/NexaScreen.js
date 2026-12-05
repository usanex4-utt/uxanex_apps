
// src/screens/detail/NexaScreen.js

import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Easing,
  Alert,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

// ============================================================
// Platform-specific speech recognition setup
// ============================================================

let ExpoSpeechRecognitionModule = null;
let useSpeechRecognitionEvent = () => { };

if (Platform.OS !== "web") {
  const mod = require("expo-speech-recognition");

  ExpoSpeechRecognitionModule = mod.ExpoSpeechRecognitionModule;
  useSpeechRecognitionEvent = mod.useSpeechRecognitionEvent;
}

// ============================================================
// Web Speech Recognition
// ============================================================

function createWebRecognition(onResult, onEnd, onError) {
  if (typeof window === "undefined") return null;

  const SR =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition ||
    null;

  if (!SR) return null;

  const rec = new SR();

  rec.lang = "en-IN";
  rec.interimResults = true;
  rec.continuous = false;

  rec.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((r) => r[0].transcript)
      .join("")
      .trim();

    const lastResult = event.results[event.results.length - 1];
    const isFinal = lastResult?.isFinal ?? false;

    onResult({ transcript, isFinal });
  };

  rec.onend = () => onEnd();

  rec.onerror = (event) => {
    onError(event.error || "speech-error");
  };

  return rec;
}

// ============================================================
// Suggestions
// ============================================================

const SUGGESTIONS = [
  {
    label: "Usanex ke features",
    prompt: "Usanex ke features samjhao",
    icon: "apps-outline",
  },
  {
    label: "Aaj ke kaam plan karo",
    prompt: "Mujhe aaj ke kaam plan karne mein help karo",
    icon: "checkbox-outline",
  },
  {
    label: "AI learning roadmap",
    prompt: "Meri AI learning roadmap banao",
    icon: "map-outline",
  },
];

// ============================================================
// Orb Component
// ============================================================

const Orb = ({ size = 72, icon = 30 }) => (
  <View
    className="rounded-full bg-[#4f8cff] items-center justify-center overflow-hidden shadow-2xl shadow-[#4f8cff]"
    style={{
      width: size,
      height: size,
    }}
  >
    <View
      className="absolute bottom-0 left-0 right-0 bg-[#1a3f9e]/55 rounded-full"
      style={{
        height: size * 0.5,
        transform: [{ translateY: size * 0.18 }],
      }}
    />

    <View
      className="absolute bg-white/35 rounded-full"
      style={{
        top: size * 0.1,
        left: size * 0.16,
        width: size * 0.42,
        height: size * 0.22,
        transform: [{ rotate: "-28deg" }],
      }}
    />

    <Ionicons name="sparkles" size={icon} color="#fff" />
  </View>
);

// ============================================================
// Suggestion Key Component
// ============================================================

const Key = ({ icon, label, onPress }) => (
  <View className="rounded-2xl bg-[#05080f] pb-[3px] shadow-lg shadow-black">
    <Pressable
      onPress={onPress}
      className="flex-row items-center h-11 px-4 rounded-2xl bg-[#152036] border border-white/6 border-t-white/18 active:translate-y-[3px]"
    >
      <Ionicons name={icon} size={16} color="#7fa8ff" />

      <Text className="text-[#f3f6ff] text-[13px] font-semibold ml-2">
        {label}
      </Text>
    </Pressable>
  </View>
);

// ============================================================
// Chat Bubble
// ============================================================

const Bubble = ({ item, onRetry }) => {
  const isUser = item.role === "user";
  const messageText = item.content ?? item.text ?? "";

  if (isUser) {
    return (
      <View className="max-w-[84%] self-end rounded-[22px] rounded-br-md bg-[#2a58c4] pb-[3px] shadow-lg shadow-[#4f8cff]/40">
        <View className="px-4 py-3 rounded-[22px] rounded-br-md bg-[#4f8cff] border-t border-white/30">
          <Text
            selectable
            className="text-white text-[15px] leading-6"
          >
            {messageText}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-row items-end self-start max-w-[92%]">
      <View className="mr-2 mb-1.5">
        <Orb size={28} icon={13} />
      </View>

      <View className="flex-shrink rounded-[22px] rounded-bl-md bg-[#05080f] pb-[3px] shadow-lg shadow-black">
        <View
          className={`px-4 py-3 rounded-[22px] rounded-bl-md bg-[#151f32] border border-white/6 border-t-white/15 ${item.error ? "border-danger/40" : ""
            }`}
        >
          <Text
            selectable
            className={`text-[15px] leading-6 ${item.error ? "text-danger" : "text-[#f3f6ff]"
              }`}
          >
            {messageText}
          </Text>

          {item.error && item.canRetry && (
            <Pressable
              onPress={onRetry}
              className="mt-3 bg-[#2a58c4] rounded-xl py-2 px-4 self-start active:opacity-70 shadow-sm"
            >
              <Text className="text-white text-[13px] font-bold">
                Tap to Retry
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
};

// ============================================================
// Main NEXA Screen
// ============================================================

export default function NexaScreen({ navigation }) {
  const { user } = useAuth();

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [lastUserMessage, setLastUserMessage] = useState("");

  const listRef = useRef(null);
  const submitLockRef = useRef(false);
  const webRecRef = useRef(null);

  const float = useRef(new Animated.Value(0)).current;

  // ==========================================================
  // Floating Orb Animation
  // ==========================================================

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== "web",
        }),

        Animated.timing(float, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== "web",
        }),
      ])
    );

    loop.start();

    return () => {
      loop.stop();
    };
  }, [float]);

  // ==========================================================
  // Native Speech Recognition Events
  // ==========================================================

  useSpeechRecognitionEvent("result", (event) => {
    if (Platform.OS === "web") return;

    const transcript =
      event.results?.[0]?.transcript?.trim() || "";

    if (!transcript) return;

    setText(transcript);

    if (event.isFinal) {
      setTimeout(() => {
        submitMessage(transcript);
      }, 150);
    }
  });

  useSpeechRecognitionEvent("end", () => {
    if (Platform.OS === "web") return;

    setRecording(false);
  });

  useSpeechRecognitionEvent("error", (event) => {
    if (Platform.OS === "web") return;

    setRecording(false);

    if (event.error === "no-speech") return;

    Alert.alert(
      "Voice error",
      event.error || "Could not capture audio"
    );
  });

  // ==========================================================
  // Cleanup Speech Recognition
  // ==========================================================

  useEffect(() => {
    return () => {
      try {
        webRecRef.current?.stop();
      } catch { }

      webRecRef.current = null;

      if (Platform.OS !== "web") {
        try {
          ExpoSpeechRecognitionModule?.stop();
        } catch { }
      }

      Speech.stop();
    };
  }, []);

  // ==========================================================
  // Auto Scroll
  // ==========================================================

  useEffect(() => {
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({
        animated: true,
      });
    }, 100);

    return () => clearTimeout(timer);
  }, [messages.length]);

  // ==========================================================
  // Start Voice Recording
  // ==========================================================

  const startRecording = async () => {
    if (recording) return;

    // Web Speech Recognition
    if (Platform.OS === "web") {
      const rec = createWebRecognition(
        ({ transcript, isFinal }) => {
          setText(transcript);

          if (isFinal) {
            setTimeout(() => {
              submitMessage(transcript);
            }, 150);
          }
        },

        () => {
          setRecording(false);
          webRecRef.current = null;
        },

        (err) => {
          setRecording(false);

          if (err === "no-speech") return;

          Alert.alert("Voice error", err);
        }
      );

      if (!rec) {
        return Alert.alert(
          "Voice not supported",
          "Please use Chrome or Edge."
        );
      }

      try {
        Speech.stop();

        rec.start();

        webRecRef.current = rec;
        setRecording(true);
      } catch (error) {
        setRecording(false);

        Alert.alert(
          "Voice unavailable",
          error.message || "Could not start voice input"
        );
      }

      return;
    }

    // Android / iOS Speech Recognition
    try {
      const permission =
        await ExpoSpeechRecognitionModule.requestPermissionsAsync();

      if (!permission.granted) {
        return Alert.alert(
          "Permission needed",
          "Allow microphone access for NEXA voice input."
        );
      }

      Speech.stop();

      setRecording(true);

      ExpoSpeechRecognitionModule.start({
        lang: "en-IN",
        interimResults: true,
        continuous: false,
        requiresOnDeviceRecognition: false,
      });
    } catch (error) {
      setRecording(false);

      Alert.alert(
        "Voice unavailable",
        error.message || "Could not start voice input"
      );
    }
  };

  // ==========================================================
  // Stop Voice Recording
  // ==========================================================

  const stopRecording = () => {
    if (Platform.OS === "web") {
      try {
        webRecRef.current?.stop();
      } catch { }

      webRecRef.current = null;
    } else {
      try {
        ExpoSpeechRecognitionModule?.stop();
      } catch { }
    }

    setRecording(false);
  };

  // ==========================================================
  // Send Message
  // ==========================================================

  const submitMessage = async (override, isRetry = false) => {
    if (submitLockRef.current) return;

    const body = String(override ?? text ?? "").trim();

    if (!body) return;

    submitLockRef.current = true;

    setText("");
    setLoading(true);
    setLastUserMessage(body);

    const userMsg = {
      id: `u${Date.now()}`,
      role: "user",
      content: body,
    };

    setMessages((currentMessages) => [
      ...currentMessages,
      userMsg,
    ]);

    try {
      // On retry, exclude the previous failed user/error pair.
      const historyMessages = isRetry
        ? messages.slice(0, -2)
        : messages;

      const history = historyMessages.slice(-8).map((message) => ({
        role: message.role,
        content: message.content ?? message.text ?? "",
      }));

      const response = await api(EP.nexaChat, {
        method: "POST",
        body: {
          message: body,
          conversation_history: history,
        },
      });

      const reply =
        response.reply ||
        response.answer ||
        "I couldn't generate a response.";

      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `a${Date.now()}`,
          role: "assistant",
          content: reply,
        },
      ]);

      if (autoSpeak && reply) {
        Speech.stop();

        Speech.speak(reply, {
          language: "en-IN",
          rate: 0.95,
          pitch: 1.0,
        });
      }
    } catch (error) {
      const errorMessage =
        error.message || "Could not reach NEXA";

      const canRetry =
        errorMessage.toLowerCase().includes("unavailable") ||
        errorMessage.includes("503") ||
        errorMessage.toLowerCase().includes("traffic");

      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `e${Date.now()}`,
          role: "assistant",
          content: `Error: ${errorMessage}`,
          error: true,
          canRetry,
        },
      ]);
    } finally {
      setLoading(false);
      submitLockRef.current = false;
    }
  };

  // ==========================================================
  // Retry Failed Message
  // ==========================================================

  const handleRetry = () => {
    if (!lastUserMessage || submitLockRef.current) return;

    // Remove the previous error and failed user message.
    setMessages((currentMessages) => {
      const updatedMessages = [...currentMessages];

      if (updatedMessages[updatedMessages.length - 1]?.error) {
        updatedMessages.pop();
      }

      if (
        updatedMessages[updatedMessages.length - 1]?.role === "user"
      ) {
        updatedMessages.pop();
      }

      return updatedMessages;
    });

    submitMessage(lastUserMessage, true);
  };

  // ==========================================================
  // Toggle Auto Speak
  // ==========================================================

  const toggleSpeak = () => {
    const next = !autoSpeak;

    setAutoSpeak(next);

    if (!next) {
      Speech.stop();
    }
  };

  const canSend = text.trim().length > 0 && !loading;

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <SafeAreaView className="flex-1 bg-[#080d18]">

      {/* Background Glow */}

      {/* Background Glow */}
      <View
        className="absolute -top-28 self-center w-80 h-80 rounded-full bg-[#4f8cff]/10"
        style={{
          pointerEvents: "none",
        }}
      />


      {/* Header */}
      <View className="h-16 flex-row items-center justify-between px-4">

        <Pressable
          onPress={() => navigation.goBack()}
          className="w-10 h-10 rounded-full bg-white/6 border border-white/10 items-center justify-center active:opacity-70"
        >
          <Ionicons
            name="arrow-back"
            size={20}
            color="#f3f6ff"
          />
        </Pressable>

        <View className="flex-row items-center">
          <Orb size={26} icon={12} />

          <Text className="text-[#f3f6ff] text-[18px] font-extrabold tracking-widest ml-2.5">
            NEXA
          </Text>
        </View>

        <View className="flex-row items-center gap-2">

          <Pressable
            onPress={toggleSpeak}
            className="w-10 h-10 rounded-full bg-white/6 border border-white/10 items-center justify-center active:opacity-70"
          >
            <Ionicons
              name={autoSpeak ? "volume-high" : "volume-mute"}
              size={18}
              color="#8dd6ff"
            />
          </Pressable>

          <Pressable
            onPress={() => {
              setMessages([]);
              setLastUserMessage("");
              setText("");
              Speech.stop();
            }}
            className="w-10 h-10 rounded-full bg-white/6 border border-white/10 items-center justify-center active:opacity-70"
          >
            <Ionicons
              name="refresh"
              size={19}
              color="#9aa9c2"
            />
          </Pressable>

        </View>
      </View>

      {/* Chat Area */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(message) => message.id}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="px-4 pt-3 pb-4 gap-4 flex-grow"

          ListEmptyComponent={
            <View className="flex-1 items-center justify-center pb-6">

              <View className="w-[190px] h-[190px] items-center justify-center">

                <View className="absolute w-[190px] h-[190px] rounded-full bg-[#4f8cff]/6" />

                <View className="absolute w-[150px] h-[150px] rounded-full bg-[#4f8cff]/10 border border-[#4f8cff]/15" />

                <Animated.View
                  style={{
                    transform: [
                      {
                        translateY: float.interpolate({
                          inputRange: [0, 1],
                          outputRange: [4, -8],
                        }),
                      },
                    ],
                  }}
                >
                  <Orb size={96} icon={40} />
                </Animated.View>

              </View>

              <Animated.View
                className="w-24 h-3.5 rounded-full bg-[#4f8cff]/30 -mt-2"
                style={{
                  opacity: float.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.9, 0.5],
                  }),
                  transform: [
                    {
                      scaleX: float.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 0.72],
                      }),
                    },
                  ],
                }}
              />

              <Text className="text-[#f3f6ff] text-[24px] font-extrabold tracking-tight mt-8">
                Namaste{user?.name ? `, ${user.name}` : ""}!
              </Text>

              <Text className="text-[#9aa9c2] text-[14px] text-center mt-1.5 px-8 leading-5">
                Aapka personal AI assistant. Aap jo chahein,
                type karein ya mic dabao.
              </Text>

              <View className="items-center gap-3 mt-7">
                {SUGGESTIONS.map((suggestion) => (
                  <Key
                    key={suggestion.label}
                    icon={suggestion.icon}
                    label={suggestion.label}
                    onPress={() => submitMessage(suggestion.prompt)}
                  />
                ))}
              </View>

            </View>
          }

          renderItem={({ item }) => (
            <Bubble
              item={item}
              onRetry={handleRetry}
            />
          )}

          ListFooterComponent={
            loading ? (
              <View className="flex-row items-center self-start mt-1">

                <View className="mr-2">
                  <Orb size={28} icon={13} />
                </View>

                <View className="rounded-full bg-[#05080f] pb-[3px] shadow-lg shadow-black">
                  <View className="flex-row items-center px-4 h-10 rounded-full bg-[#151f32] border border-white/6 border-t-white/15">

                    <View className="flex-row gap-1">
                      <View className="w-1.5 h-1.5 rounded-full bg-[#7fa8ff]" />
                      <View className="w-1.5 h-1.5 rounded-full bg-[#7fa8ff]/70" />
                      <View className="w-1.5 h-1.5 rounded-full bg-[#7fa8ff]/40" />
                    </View>

                    <Text className="text-[#9aa9c2] text-xs ml-2.5">
                      NEXA is thinking…
                    </Text>

                  </View>
                </View>

              </View>
            ) : null
          }
        />

        {/* Recording Indicator */}
        {recording && (
          <View className="flex-row items-center px-4 py-2 bg-red-500/10">

            <View className="w-2 h-2 rounded-full bg-red-500" />

            <Text className="text-red-300 text-[12px] ml-2">
              Listening… tap mic to stop
            </Text>

          </View>
        )}

        {/* Message Composer */}
        <View className="px-3 pt-2 pb-2 bg-[#080d18]">

          <View className="rounded-[30px] bg-[#04070d] pb-[3px] shadow-2xl shadow-black">

            <View className="flex-row items-end gap-2 p-1.5 rounded-[30px] border border-white/6 border-t-white/18 bg-[#101827]">

              {/* Microphone */}
              <Pressable
                onPress={recording ? stopRecording : startRecording}
                className={`w-11 h-11 rounded-full items-center justify-center ${recording
                    ? "bg-red-500"
                    : "bg-[#0d1527] border border-white/10"
                  }`}
              >
                <Ionicons
                  name={recording ? "stop" : "mic"}
                  size={20}
                  color={recording ? "#fff" : "#8dd6ff"}
                />
              </Pressable>

              {/* Text Input */}
              <TextInput
                value={text}
                onChangeText={setText}
                multiline
                maxLength={5000}
                placeholder="Ask NEXA anything..."
                placeholderTextColor="#6f7e98"
                className="flex-1 max-h-[110px] min-h-[44px] px-4 py-3 text-[#f3f6ff] text-[15px]"
              />

              {/* Send Button */}
              <View
                className={`rounded-full pb-[3px] ${canSend
                    ? "bg-[#2a58c4] shadow-lg shadow-[#4f8cff]/50"
                    : "bg-[#0a0f1a]"
                  }`}
              >
                <Pressable
                  onPress={() => submitMessage()}
                  disabled={!canSend}
                  className={`w-11 h-11 rounded-full items-center justify-center active:translate-y-[3px] ${canSend
                      ? "bg-[#4f8cff] border-t border-white/35"
                      : "bg-[#182235]"
                    }`}
                >
                  <Ionicons
                    name="arrow-up"
                    size={21}
                    color={canSend ? "#fff" : "#5d6a80"}
                  />
                </Pressable>
              </View>

            </View>
          </View>

          <Text className="text-[#9aa9c2]/70 text-[11px] text-center mt-2">
            NEXA can sometimes make mistakes.
          </Text>

        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
