
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import AiChatBubble from "../../components/ai/AiChatBubble";
import AiOrb from "../../components/ai/AiOrb";

// ============================================================
// SPEECH RECOGNITION SETUP
// ============================================================

let ExpoSpeechRecognitionModule = null;
let useSpeechRecognitionEvent = () => {};

if (Platform.OS !== "web") {
  const mod = require("expo-speech-recognition");
  ExpoSpeechRecognitionModule = mod.ExpoSpeechRecognitionModule;
  useSpeechRecognitionEvent = mod.useSpeechRecognitionEvent;
}

// ============================================================
// WEB SPEECH RECOGNITION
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
      .map((result) => result[0].transcript)
      .join("")
      .trim();

    const lastResult = event.results[event.results.length - 1];
    onResult({
      transcript,
      isFinal: lastResult?.isFinal ?? false,
    });
  };

  rec.onend = onEnd;
  rec.onerror = (event) => onError(event.error || "speech-error");

  return rec;
}

// ============================================================
// MAIN SCREEN
// ============================================================

export default function NexaScreen({
  navigation,
  route,
  onBack,
}) {
  const { user } = useAuth();

  const {
    mode = "nexa",
    ownerId,
    ownerName = "Profile Owner",
  } = route?.params || {};

  const isSpirit = mode === "spirit";

  const assistantName = "AI Spirit";
  const accentColor = isSpirit ? "#7950d8" : "#4f8cff";

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [lastUserMessage, setLastUserMessage] = useState("");

  const listRef = useRef(null);
  const submitLockRef = useRef(false);
  const webRecRef = useRef(null);

  // ==========================================================
  // SEND MESSAGE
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

    setMessages((current) => [...current, userMsg]);

    try {
      const historyMessages = isRetry
        ? messages.slice(0, -2)
        : messages;

      const history = historyMessages.slice(-8).map((message) => ({
        role: message.role,
        content: message.content ?? message.text ?? "",
      }));

      let response;

      if (isSpirit) {
        const effectiveOwnerId = ownerId || user?.id;

        if (
          !effectiveOwnerId ||
          !Number.isInteger(Number(effectiveOwnerId))
        ) {
          throw new Error("Invalid profile owner ID.");
        }

        response = await api(EP.aiSpiritChat, {
          method: "POST",
          body: {
            spirit_owner_id: Number(effectiveOwnerId),
            message: body,
          },
        });
      } else {
        response = await api(EP.nexaChat, {
          method: "POST",
          body: {
            message: body,
            conversation_history: history,
          },
        });
      }

      const reply = isSpirit
        ? response.message || "AI Spirit could not generate a response."
        : response.reply ||
          response.answer ||
          "I couldn't generate a response.";

      setMessages((current) => [
        ...current,
        {
          id: `a${Date.now()}`,
          role: "assistant",
          content: reply,
        },
      ]);

      // Voice response works for BOTH NEXA and AI Spirit.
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
        error.message || "Could not reach AI Spirit.";

      const canRetry =
        errorMessage.toLowerCase().includes("unavailable") ||
        errorMessage.includes("503") ||
        errorMessage.toLowerCase().includes("traffic");

      setMessages((current) => [
        ...current,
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
  // NATIVE SPEECH EVENTS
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
      event.error || "Could not capture audio."
    );
  });

  // ==========================================================
  // CLEANUP
  // ==========================================================

  useEffect(() => {
    return () => {
      try {
        webRecRef.current?.stop();
      } catch {}

      webRecRef.current = null;

      if (Platform.OS !== "web") {
        try {
          ExpoSpeechRecognitionModule?.stop();
        } catch {}
      }

      Speech.stop();
    };
  }, []);

  // ==========================================================
  // AUTO SCROLL
  // ==========================================================

  useEffect(() => {
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 100);

    return () => clearTimeout(timer);
  }, [messages.length]);

  // ==========================================================
  // START RECORDING
  // ==========================================================

  const startRecording = async () => {
    if (recording || loading) return;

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

          if (err !== "no-speech") {
            Alert.alert("Voice error", err);
          }
        }
      );

      if (!rec) {
        Alert.alert(
          "Voice not supported",
          "Please use Chrome or Edge."
        );
        return;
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
          error.message || "Could not start voice input."
        );
      }

      return;
    }

    try {
      const permission =
        await ExpoSpeechRecognitionModule.requestPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission needed",
          "Allow microphone access for AI Spirit voice input."
        );
        return;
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
        error.message || "Could not start voice input."
      );
    }
  };

  // ==========================================================
  // STOP RECORDING
  // ==========================================================

  const stopRecording = () => {
    if (Platform.OS === "web") {
      try {
        webRecRef.current?.stop();
      } catch {}

      webRecRef.current = null;
    } else {
      try {
        ExpoSpeechRecognitionModule?.stop();
      } catch {}
    }

    setRecording(false);
  };

  // ==========================================================
  // RETRY
  // ==========================================================

  const handleRetry = () => {
    if (!lastUserMessage || submitLockRef.current) return;

    setMessages((current) => {
      const updated = [...current];

      if (updated[updated.length - 1]?.error) {
        updated.pop();
      }

      if (updated[updated.length - 1]?.role === "user") {
        updated.pop();
      }

      return updated;
    });

    submitMessage(lastUserMessage, true);
  };

  // ==========================================================
  // SPEECH TOGGLE
  // ==========================================================

  const toggleSpeak = () => {
    const next = !autoSpeak;
    setAutoSpeak(next);

    if (!next) {
      Speech.stop();
    }
  };

  // ==========================================================
  // BACK
  // ==========================================================

  const handleBack = () => {
    Speech.stop();

    if (recording) {
      stopRecording();
    }

    if (onBack) {
      onBack();
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("Tabs", {
        screen: "Home",
      });
    }
  };

  const canSend = text.trim().length > 0 && !loading;

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <SafeAreaView className="flex-1 bg-[#070d18]">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        {/* HEADER */}

        <View className="flex-row items-center px-4 py-3 border-b border-white/8">
          <Pressable
            onPress={handleBack}
            className="w-10 h-10 rounded-full bg-white/5 items-center justify-center"
          >
            <Ionicons name="chevron-back" size={23} color="#fff" />
          </Pressable>

          <View className="ml-3 mr-2">
            <AiOrb size={40} backgroundColor="#17152d" />
          </View>

          <View className="flex-1">
            <Text className="text-white font-extrabold text-[15px]">
              AI Spirit
            </Text>

            <Text className="text-[#b49af5] text-[11px] mt-0.5">
              {isSpirit
                ? "Your AI Spirit Conversation"
                : "Your AI Assistant"}
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={toggleSpeak}
              className="w-10 h-10 rounded-full bg-white/5 items-center justify-center"
            >
              <Ionicons
                name={autoSpeak ? "volume-high" : "volume-mute"}
                size={18}
                color="#b49af5"
              />
            </Pressable>

            <Pressable
              onPress={() => {
                if (recording) stopRecording();

                setMessages([]);
                setLastUserMessage("");
                setText("");
                Speech.stop();
              }}
              className="w-10 h-10 rounded-full bg-white/5 items-center justify-center"
            >
              <Ionicons
                name="refresh"
                size={19}
                color="#9aa9c2"
              />
            </Pressable>
          </View>
        </View>

        {/* CHAT */}

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <AiChatBubble
              item={item}
              assistantName={assistantName}
              accentColor={accentColor}
              onRetry={!isSpirit ? handleRetry : undefined}
            />
          )}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 18,
            paddingBottom: 18,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: true })
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-7">
              <AiOrb size={100} backgroundColor="#17152d" />

              <Text className="text-white text-[20px] font-extrabold mt-5 text-center">
                {isSpirit
                  ? `Meet ${ownerName}'s AI Spirit`
                  : `Namaste${user?.name ? `, ${user.name}` : ""}!`}
              </Text>

              <Text className="text-[#8290a8] text-[13px] text-center leading-6 mt-3">
                {isSpirit
                  ? "Start a conversation with this AI Spirit. You can type or speak your message."
                  : "Meet AI Spirit, your personal AI assistant. Ask questions, explore ideas and get help with your tasks."}
              </Text>

              <View className="mt-6 px-4 py-3 rounded-2xl bg-white/5 border border-white/8">
                <Text className="text-[#c4b5fd] text-[12px] text-center">
                  {isSpirit
                    ? "You are chatting with AI Spirit, not directly with the profile owner."
                    : "Your AI Spirit is ready to help you."}
                </Text>
              </View>
            </View>
          }
          ListFooterComponent={
            loading ? (
              <View className="flex-row items-center px-1 pb-2">
                <AiOrb size={32} backgroundColor="#17152d" />

                <Text className="text-[#a78bfa] text-[12px] ml-2">
                  AI Spirit is thinking...
                </Text>
              </View>
            ) : null
          }
        />

        {/* RECORDING INDICATOR */}

        {recording && (
          <View className="flex-row items-center px-5 py-2 bg-red-500/10">
            <View className="w-2 h-2 rounded-full bg-red-500" />

            <Text className="text-red-300 text-[12px] ml-2">
              Listening... tap mic to stop
            </Text>
          </View>
        )}

        {/* INPUT */}

        <View className="px-3 py-3 border-t border-white/8 bg-[#0b1424]">
          <View className="flex-row items-end rounded-[24px] bg-[#152036] border border-white/10 px-3 py-2">
            <Pressable
              onPress={recording ? stopRecording : startRecording}
              disabled={loading}
              className={`w-10 h-10 rounded-full items-center justify-center mb-0.5 ${
                recording ? "bg-red-500" : "bg-white/5"
              }`}
            >
              <Ionicons
                name={recording ? "stop" : "mic"}
                size={19}
                color={recording ? "#fff" : "#b49af5"}
              />
            </Pressable>

            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Message AI Spirit..."
              placeholderTextColor="#71809a"
              multiline
              maxLength={isSpirit ? 4000 : 5000}
              editable={!loading}
              className="flex-1 text-white text-[14px] px-2 py-2 max-h-28"
              style={{
                minHeight: 40,
                textAlignVertical: "center",
              }}
            />

            <Pressable
              onPress={() => submitMessage()}
              disabled={!canSend}
              className={`w-10 h-10 rounded-full items-center justify-center mb-0.5 ${
                canSend ? "bg-[#7950d8]" : "bg-white/10"
              }`}
            >
              <Ionicons
                name="send"
                size={17}
                color={canSend ? "#fff" : "#71809a"}
              />
            </Pressable>
          </View>

          <Text className="text-[#64748b] text-[10px] text-center mt-2">
            {isSpirit
              ? "AI-generated responses may not always be accurate."
              : "AI Spirit can sometimes make mistakes."}
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
