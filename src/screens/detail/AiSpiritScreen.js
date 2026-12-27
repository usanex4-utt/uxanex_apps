import { useCallback, useEffect, useState } from "react";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import NexaScreen from "./NexaScreen";
import { renderSpiritSettings } from "./aiSpiritScreen/renderSpiritSettings";

// ============================================================
// MAIN SCREEN
// ============================================================

export default function AiSpiritScreen({ navigation, route }) {
  const { user } = useAuth();

  const { ownerId, ownerName = "Profile Owner", isOwner = false } = route?.params || {};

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
      setSettingsError(error.message || "Unable to load AI Spirit settings.");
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
        enabled: data.enabled !== undefined ? !!data.enabled : previous.enabled,
        availability_mode: data.availability_mode || previous.availability_mode,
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
      setSettingsError(error.message || "Consent update failed.");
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
    return renderSpiritSettings({
      navigation,
      settingsLoading,
      setShowOwnerChat,
      effectiveOwnerId,
      settingsError,
      settings,
      saving,
      updateConsent,
      updateSettings,
      loadSettings,
    });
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
