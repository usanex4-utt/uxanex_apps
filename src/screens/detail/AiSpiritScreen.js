
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

// ============================================================
// AI SPIRIT ORB - ANIMATED GIF
// ============================================================

function SpiritOrb({ size = 54 }) {
  return (
    <View
      className="rounded-full items-center justify-center bg-[#6d42c7]/20 border border-[#c4b5fd]/50"
      style={{
        width: size,
        height: size,
        shadowColor: "#a78bfa",
        shadowOpacity: 0.65,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 0 },
        elevation: 7,
      }}
    >
      <Image
        source={require("../../../assets/loading.gif")}
        style={{
          width: size * 0.88,
          height: size * 0.88,
        }}
        resizeMode="contain"
      />
    </View>
  );
}

// ============================================================
// COMMON BUTTON
// ============================================================

function ActionButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  secondary = false,
  icon,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className={`min-h-12 px-4 rounded-2xl flex-row items-center justify-center ${
        secondary
          ? "bg-white/5 border border-white/10"
          : "bg-[#7950d8]"
      } ${disabled ? "opacity-50" : "active:opacity-75"}`}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          {icon ? (
            <Ionicons
              name={icon}
              size={17}
              color="#fff"
              style={{ marginRight: 8 }}
            />
          ) : null}

          <Text className="text-white font-bold text-[14px]">
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

// ============================================================
// SETTING ROW
// ============================================================

function SettingRow({
  title,
  description,
  value,
  onPress,
  disabled = false,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className="flex-row items-center justify-between py-4 border-b border-white/8"
    >
      <View className="flex-1 pr-4">
        <Text className="text-white font-bold text-[14px]">
          {title}
        </Text>

        <Text className="text-[#8290a8] text-[12px] leading-5 mt-1">
          {description}
        </Text>
      </View>

      <View
        className={`w-12 h-7 rounded-full justify-center px-1 ${
          value ? "bg-[#7950d8]" : "bg-[#344054]"
        }`}
      >
        <View
          className={`w-5 h-5 rounded-full bg-white ${
            value ? "self-end" : "self-start"
          }`}
        />
      </View>
    </Pressable>
  );
}

// ============================================================
// CHAT BUBBLE
// ============================================================

function ChatBubble({ item, ownerName = "Profile Owner" }) {
  const isUser = item.role === "user";

  return (
    <View
      className={`w-full mb-4 ${
        isUser ? "items-end" : "items-start"
      }`}
    >
      {!isUser && (
        <View className="flex-row items-center mb-2 ml-1">
          <SpiritOrb size={29} />

          <Text className="text-[#c4b5fd] text-[12px] font-bold ml-2">
            {ownerName} AI Spirit
          </Text>
        </View>
      )}

      <View
        className={`max-w-[86%] px-4 py-3 rounded-[22px] ${
          isUser
            ? "bg-[#6845bf] rounded-br-md"
            : "bg-[#151f32] border border-white/10 rounded-bl-md"
        }`}
      >
        <Text
          selectable
          className={`text-[14px] leading-[22px] ${
            isUser ? "text-white" : "text-[#edf0fa]"
          }`}
        >
          {item.content}
        </Text>
      </View>
    </View>
  );
}

// ============================================================
// MAIN SCREEN
// ============================================================

export default function AiSpiritScreen({ navigation, route }) {
  const {
    ownerId,
    ownerName = "Profile Owner",
    isOwner = false,
  } = route?.params || {};

  const [settings, setSettings] = useState({
    enabled: false,
    availability_mode: "offline_only",
    manually_available: false,
    learning_enabled: false,
    allow_connected_users: false,
  });

  const [settingsLoading, setSettingsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");

  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const listRef = useRef(null);

  // ----------------------------------------------------------
  // LOAD OWNER SETTINGS
  // ----------------------------------------------------------

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    setSettingsError("");

    try {
      const data = await api(EP.aiSpiritSettings);

      setSettings({
        enabled: !!data.enabled,
        availability_mode: data.availability_mode || "offline_only",
        manually_available: !!data.manually_available,
        learning_enabled: !!data.learning_enabled,
        allow_connected_users: !!data.allow_connected_users,
      });
    } catch (error) {
      setSettingsError(
        error.message || "Unable to load AI Spirit settings."
      );
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOwner) {
      loadSettings();
    }
  }, [isOwner, loadSettings]);

  // ----------------------------------------------------------
  // UPDATE SETTINGS
  // ----------------------------------------------------------

  const updateSettings = async (payload) => {
    if (saving) return false;

    setSaving(true);
    setSettingsError("");

    try {
      const data = await api(EP.aiSpiritSettings, {
        method: "PUT",
        body: payload,
      });

      setSettings((previous) => ({
        ...previous,
        enabled:
          data.enabled !== undefined
            ? !!data.enabled
            : previous.enabled,
        availability_mode:
          data.availability_mode || previous.availability_mode,
        manually_available:
          data.manually_available !== undefined
            ? !!data.manually_available
            : previous.manually_available,
      }));

      return true;
    } catch (error) {
      setSettingsError(error.message || "Settings update failed.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  // ----------------------------------------------------------
  // UPDATE CONSENT
  // ----------------------------------------------------------

  const updateConsent = async (learning, connectedUsers) => {
    if (saving) return;

    setSaving(true);
    setSettingsError("");

    try {
      await api(EP.aiSpiritConsent, {
        method: "POST",
        body: {
          learning_enabled: learning,
          allow_connected_users: learning && connectedUsers,
        },
      });

      await loadSettings();
    } catch (error) {
      setSettingsError(error.message || "Consent update failed.");
    } finally {
      setSaving(false);
    }
  };

  // ----------------------------------------------------------
  // VISITOR CHAT
  // ----------------------------------------------------------

  const sendMessage = async () => {
    const content = message.trim();

    if (!content || sending) return;

    if (!ownerId || !Number.isInteger(Number(ownerId))) {
      Alert.alert("AI Spirit", "Invalid profile owner.");
      return;
    }

    const userMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content,
    };

    setMessages((previous) => [...previous, userMessage]);
    setMessage("");
    setSending(true);

    try {
      const response = await api(EP.aiSpiritChat, {
        method: "POST",
        body: {
          spirit_owner_id: Number(ownerId),
          message: content,
        },
      });

      setMessages((previous) => [
        ...previous,
        {
          id: `spirit-${Date.now()}`,
          role: "assistant",
          content:
            response.message || "AI Spirit could not generate a response.",
        },
      ]);
        } catch (error) {
      console.log(
        "AI SPIRIT ERROR:",
        error?.response?.status,
        error?.response?.data || error.message
      );

      setMessages((previous) => [
        ...previous,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: error.message || "Message could not be sent.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  // ==========================================================
  // OWNER SETTINGS SCREEN
  // ==========================================================

  if (isOwner) {
    return (
      <SafeAreaView className="flex-1 bg-[#070d18]">
        <View className="flex-row items-center px-4 py-3 border-b border-white/8">
          <Pressable
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-white/5 items-center justify-center"
          >
            <Ionicons name="chevron-back" size={23} color="#fff" />
          </Pressable>

          <Text className="flex-1 text-center text-white text-[17px] font-extrabold mr-10">
            AI Spirit Settings
          </Text>
        </View>

        {settingsLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#a78bfa" />

            <Text className="text-[#8290a8] mt-3 text-[13px]">
              Loading settings...
            </Text>
          </View>
        ) : (
          <FlatList
            data={[{ id: "settings" }]}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              padding: 18,
              paddingBottom: 50,
            }}
            renderItem={() => (
              <View>
                <View className="items-center py-6">
                  <SpiritOrb size={86} />

                  <Text className="text-white text-[23px] font-extrabold mt-4">
                    Your AI Spirit
                  </Text>

                  <Text className="text-[#8290a8] text-[13px] text-center mt-2 leading-5 px-5">
                    Let your connected users interact with an AI
                    version of your profile.
                  </Text>
                </View>

                {settingsError ? (
                  <View className="p-3 rounded-xl bg-red-500/10 border border-red-400/20 mb-4">
                    <Text className="text-red-300 text-[12px]">
                      {settingsError}
                    </Text>
                  </View>
                ) : null}

                <View className="bg-[#101a2b] rounded-3xl px-4 border border-white/8">
                  <Text className="text-[#c4b5fd] font-extrabold text-[13px] pt-4">
                    PRIVACY & CONSENT
                  </Text>

                  <SettingRow
                    title="Allow AI learning"
                    description="Allow AI Spirit to learn from permitted profile conversations and memories."
                    value={settings.learning_enabled}
                    disabled={saving}
                    onPress={() =>
                      updateConsent(
                        !settings.learning_enabled,
                        !settings.learning_enabled
                          ? settings.allow_connected_users
                          : false
                      )
                    }
                  />

                  <SettingRow
                    title="Allow connected users"
                    description="Let connected users chat with your AI Spirit."
                    value={settings.allow_connected_users}
                    disabled={saving || !settings.learning_enabled}
                    onPress={() =>
                      updateConsent(
                        true,
                        !settings.allow_connected_users
                      )
                    }
                  />
                </View>

                <View className="bg-[#101a2b] rounded-3xl px-4 border border-white/8 mt-4">
                  <Text className="text-[#c4b5fd] font-extrabold text-[13px] pt-4">
                    AI SPIRIT STATUS
                  </Text>

                  <SettingRow
                    title="Enable AI Spirit"
                    description="Make your AI Spirit available according to your availability settings."
                    value={settings.enabled}
                    disabled={
                      saving ||
                      (!settings.learning_enabled && !settings.enabled)
                    }
                    onPress={() =>
                      updateSettings({ enabled: !settings.enabled })
                    }
                  />

                  <View className="py-4">
                    <Text className="text-white font-bold text-[14px]">
                      Availability mode
                    </Text>

                    <Text className="text-[#8290a8] text-[12px] mt-1 mb-3">
                      Choose when connected users can chat.
                    </Text>

                    {[
                      {
                        value: "offline_only",
                        title: "When I'm offline",
                        description: "Available only when you are offline.",
                      },
                      {
                        value: "manual",
                        title: "Manual availability",
                        description: "You decide when your AI Spirit is available.",
                      },
                      {
                        value: "always",
                        title: "Always available",
                        description: "Available anytime when enabled.",
                      },
                    ].map((option) => {
                      const selected =
                        settings.availability_mode === option.value;

                      return (
                        <Pressable
                          key={option.value}
                          disabled={saving || !settings.enabled}
                          onPress={() =>
                            updateSettings({
                              availability_mode: option.value,
                            })
                          }
                          className={`flex-row items-center p-3 rounded-2xl mb-2 border ${
                            selected
                              ? "bg-[#7950d8]/15 border-[#a78bfa]/50"
                              : "bg-white/5 border-white/8"
                          }`}
                        >
                          <View
                            className={`w-5 h-5 rounded-full border-2 items-center justify-center mr-3 ${
                              selected
                                ? "border-[#a78bfa]"
                                : "border-[#64748b]"
                            }`}
                          >
                            {selected ? (
                              <View className="w-2.5 h-2.5 rounded-full bg-[#a78bfa]" />
                            ) : null}
                          </View>

                          <View className="flex-1">
                            <Text className="text-white text-[13px] font-bold">
                              {option.title}
                            </Text>

                            <Text className="text-[#8290a8] text-[11px] mt-1">
                              {option.description}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>

                  {settings.availability_mode === "manual" && (
                    <SettingRow
                      title="I'm available"
                      description="Turn this on to allow visitors to chat with your AI Spirit."
                      value={settings.manually_available}
                      disabled={saving || !settings.enabled}
                      onPress={() =>
                        updateSettings({
                          manually_available: !settings.manually_available,
                        })
                      }
                    />
                  )}
                </View>

                <View className="mt-5 p-4 rounded-2xl bg-[#7950d8]/10 border border-[#a78bfa]/20">
                  <View className="flex-row items-center mb-2">
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={18}
                      color="#c4b5fd"
                    />

                    <Text className="text-[#c4b5fd] font-bold ml-2 text-[13px]">
                      Your control matters
                    </Text>
                  </View>

                  <Text className="text-[#a5b0c5] text-[12px] leading-5">
                    You can disable AI Spirit or revoke connected-user
                    permission at any time. Chat access is also checked
                    by the server.
                  </Text>
                </View>

                <Pressable
                  onPress={loadSettings}
                  disabled={saving}
                  className="mt-5 h-11 rounded-2xl bg-white/5 border border-white/10 flex-row items-center justify-center"
                >
                  <Ionicons name="refresh" size={16} color="#c4b5fd" />

                  <Text className="text-white font-bold text-[13px] ml-2">
                    Refresh settings
                  </Text>
                </Pressable>
              </View>
            )}
          />
        )}
      </SafeAreaView>
    );
  }

  // ==========================================================
  // VISITOR CHAT SCREEN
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
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-white/5 items-center justify-center"
          >
            <Ionicons name="chevron-back" size={23} color="#fff" />
          </Pressable>


          <View className="flex-1 ml-3">
            <Text className="text-white font-extrabold text-[15px]">
              {ownerName}'s AI Spirit
            </Text>

            <Text className="text-[#b49af5] text-[11px] mt-0.5">
              AI Spirit
            </Text>
          </View>
        </View>

        {/* CHAT MESSAGES */}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ChatBubble item={item} ownerName={ownerName} />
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
              <SpiritOrb size={82} />

              <Text className="text-white text-[20px] font-extrabold mt-5 text-center">
                Meet {ownerName}'s AI Spirit
              </Text>

              <Text className="text-[#8290a8] text-[13px] text-center leading-6 mt-3">
                Start a conversation with this profile's AI Spirit.
                Ask something and get a response based on the
                information shared with it.
              </Text>

              <View className="mt-6 px-4 py-3 rounded-2xl bg-white/5 border border-white/8">
                <Text className="text-[#c4b5fd] text-[12px] text-center">
                  Your conversation is with AI Spirit, not directly
                  with the profile owner.
                </Text>
              </View>
            </View>
          }
        />

        {/* THINKING INDICATOR */}
        {sending ? (
          <View className="flex-row items-center px-5 pb-2">
            <ActivityIndicator size="small" color="#a78bfa" />

            <Text className="text-[#a78bfa] text-[12px] ml-2">
              AI Spirit is thinking...
            </Text>
          </View>
        ) : null}

        {/* MESSAGE INPUT */}
        <View className="px-3 py-3 border-t border-white/8 bg-[#0b1424]">
          <View className="flex-row items-end rounded-[24px] bg-[#152036] border border-white/10 px-3 py-2">
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Message AI Spirit..."
              placeholderTextColor="#71809a"
              multiline
              maxLength={4000}
              editable={!sending}
              className="flex-1 text-white text-[14px] px-2 py-2 max-h-28"
              style={{
                minHeight: 40,
                textAlignVertical: "center",
              }}
            />

            <Pressable
              onPress={sendMessage}
              disabled={!message.trim() || sending}
              className={`w-10 h-10 rounded-full items-center justify-center mb-0.5 ${
                message.trim() && !sending
                  ? "bg-[#7950d8]"
                  : "bg-white/10"
              }`}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons
                  name="send"
                  size={17}
                  color={message.trim() ? "#fff" : "#71809a"}
                />
              )}
            </Pressable>
          </View>

          <Text className="text-[#64748b] text-[10px] text-center mt-2">
            AI-generated responses may not always be accurate.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
