
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  FlatList,
  ActivityIndicator,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import NexaScreen from "./NexaScreen";

// ============================================================
// AI SPIRIT ORB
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
// MAIN SCREEN
// ============================================================

export default function AiSpiritScreen({ navigation, route }) {
  const { user } = useAuth();

  const {
    ownerId,
    ownerName = "Profile Owner",
    isOwner = false,
  } = route?.params || {};

  const effectiveOwnerId = ownerId || user?.id;
  const effectiveOwnerName = user?.name || ownerName || "You";

  const [showOwnerChat, setShowOwnerChat] = useState(false);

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

  // ==========================================================
  // LOAD SETTINGS
  // ==========================================================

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

  // ==========================================================
  // UPDATE SETTINGS
  // ==========================================================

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
      setSettingsError(
        error.message || "Settings update failed."
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  // ==========================================================
  // UPDATE CONSENT
  // ==========================================================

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
      setSettingsError(
        error.message || "Consent update failed."
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================================
  // OWNER CHAT SCREEN
  // ==========================================================

  if (isOwner && showOwnerChat) {
    return (
      <NexaScreen
        navigation={navigation}
        onBack={() => setShowOwnerChat(false)}
        route={{
          params: {
            mode: "spirit",
            ownerId: effectiveOwnerId,
            ownerName: effectiveOwnerName,
          },
        }}
      />
    );
  }

  // ==========================================================
  // OWNER SETTINGS SCREEN
  // ==========================================================

  if (isOwner) {
    return (
      <SafeAreaView className="flex-1 bg-[#070d18]">
        {/* HEADER */}

        <View className="flex-row items-center px-4 py-3 border-b border-white/8">
          <Pressable
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate("Tabs", {
                  screen: "Home",
                });
              }
            }}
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
                {/* HERO */}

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

                {/* OWNER CHAT BUTTON */}

                <View className="mb-5">
                  <ActionButton
                    title="Chat with My AI Spirit"
                    icon="chatbubbles"
                    onPress={() => setShowOwnerChat(true)}
                    disabled={!effectiveOwnerId}
                  />

                  <Text className="text-[#8290a8] text-[11px] text-center mt-2">
                    Talk to your AI Spirit using text or voice.
                  </Text>
                </View>

                {/* ERROR */}

                {settingsError ? (
                  <View className="p-3 rounded-xl bg-red-500/10 border border-red-400/20 mb-4">
                    <Text className="text-red-300 text-[12px]">
                      {settingsError}
                    </Text>
                  </View>
                ) : null}

                {/* PRIVACY */}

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

                {/* STATUS */}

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
                      updateSettings({
                        enabled: !settings.enabled,
                      })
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
                        description:
                          "Available only when you are offline.",
                      },
                      {
                        value: "manual",
                        title: "Manual availability",
                        description:
                          "You decide when your AI Spirit is available.",
                      },
                      {
                        value: "always",
                        title: "Always available",
                        description:
                          "Available anytime when enabled.",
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
                          manually_available:
                            !settings.manually_available,
                        })
                      }
                    />
                  )}
                </View>

                {/* PRIVACY NOTE */}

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

                {/* REFRESH */}

                <Pressable
                  onPress={loadSettings}
                  disabled={saving}
                  className="mt-5 h-11 rounded-2xl bg-white/5 border border-white/10 flex-row items-center justify-center"
                >
                  <Ionicons
                    name="refresh"
                    size={16}
                    color="#c4b5fd"
                  />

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
  // VISITOR CHAT
  // ==========================================================

  return (
    <NexaScreen
      navigation={navigation}
      route={{
        params: {
          mode: "spirit",
          ownerId,
          ownerName,
        },
      }}
    />
  );
}
