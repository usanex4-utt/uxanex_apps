import { useEffect, useRef, useState } from "react";
import { Platform, Alert } from "react-native";

import * as Speech from "expo-speech";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "./nexaScreen/speech";
import { createWebRecognition } from "./nexaScreen/helpers";
import { renderNexaScreen } from "./nexaScreen/renderNexaScreen";

// ============================================================
// MAIN SCREEN
// ============================================================

export default function NexaScreen({ navigation, route, onBack }) {
  const { user } = useAuth();

  const { mode = "nexa", ownerId, ownerName = "Profile Owner" } = route?.params || {};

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
      const historyMessages = isRetry ? messages.slice(0, -2) : messages;

      const history = historyMessages.slice(-8).map((message) => ({
        role: message.role,
        content: message.content ?? message.text ?? "",
      }));

      let response;

      if (isSpirit) {
        const effectiveOwnerId = ownerId || user?.id;

        if (!effectiveOwnerId || !Number.isInteger(Number(effectiveOwnerId))) {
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
        : response.reply || response.answer || "I couldn't generate a response.";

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
      const errorMessage = error.message || "Could not reach AI Spirit.";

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

    const transcript = event.results?.[0]?.transcript?.trim() || "";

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

    Alert.alert("Voice error", event.error || "Could not capture audio.");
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
        },
      );

      if (!rec) {
        Alert.alert("Voice not supported", "Please use Chrome or Edge.");
        return;
      }

      try {
        Speech.stop();
        rec.start();

        webRecRef.current = rec;
        setRecording(true);
      } catch (error) {
        setRecording(false);
        Alert.alert("Voice unavailable", error.message || "Could not start voice input.");
      }

      return;
    }

    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();

      if (!permission.granted) {
        Alert.alert("Permission needed", "Allow microphone access for AI Spirit voice input.");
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

      Alert.alert("Voice unavailable", error.message || "Could not start voice input.");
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

  return renderNexaScreen({
    handleBack,
    isSpirit,
    toggleSpeak,
    autoSpeak,
    recording,
    stopRecording,
    setMessages,
    setLastUserMessage,
    setText,
    listRef,
    messages,
    assistantName,
    accentColor,
    handleRetry,
    ownerName,
    user,
    loading,
    startRecording,
    text,
    submitMessage,
    canSend,
  });
}
