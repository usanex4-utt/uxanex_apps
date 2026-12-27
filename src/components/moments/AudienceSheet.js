import { useEffect, useState } from "react";

import { Modal, View, Text, Pressable, Alert } from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { Avatar } from "../ui";

import { MomentsAPI } from "../../api/moments";
import { renderPressable } from "./audienceSheet/renderPressable";

// =====================================================
// AUDIENCE SHEET
// =====================================================

export default function AudienceSheet({
  visible,
  initialAudience,
  initialSelected,
  onClose,
  onSave,
}) {
  const [audience, setAudience] = useState(initialAudience || "connections");

  const [selected, setSelected] = useState(initialSelected || []);

  const [showPeople, setShowPeople] = useState(false);

  const [tab, setTab] = useState("connections");

  const [users, setUsers] = useState([]);

  const [loading, setLoading] = useState(false);

  // ===================================================
  // RESET WHEN SHEET OPENS
  // ===================================================

  useEffect(() => {
    if (visible) {
      setAudience(initialAudience || "connections");

      setSelected(Array.isArray(initialSelected) ? initialSelected : []);

      setShowPeople(initialAudience === "selected_people");
    }
  }, [visible, initialAudience, initialSelected]);

  // ===================================================
  // FETCH AUDIENCE USERS
  // ===================================================

  useEffect(() => {
    if (!visible || !showPeople) return;

    let active = true;

    const fetchUsers = async () => {
      setLoading(true);

      try {
        const response = await MomentsAPI.audienceUsers(tab);

        if (!active) return;

        setUsers(Array.isArray(response?.users) ? response.users : []);
      } catch (error) {
        if (active) {
          setUsers([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchUsers();

    return () => {
      active = false;
    };
  }, [visible, showPeople, tab]);

  // ===================================================
  // TOGGLE SINGLE USER
  // ===================================================

  const toggle = (user) => {
    if (!user?.user_id) return;

    setSelected((previous) => {
      const exists = previous.includes(user.user_id);

      if (exists) {
        return previous.filter((id) => id !== user.user_id);
      }

      return [...previous, user.user_id];
    });
  };

  // ===================================================
  // SELECT ALL USERS
  // ===================================================

  const selectAll = () => {
    const ids = users.map((user) => user.user_id).filter(Boolean);

    setSelected((previous) => {
      return [...new Set([...previous, ...ids])].slice(0, 500);
    });
  };

  // ===================================================
  // CLEAR ALL
  // ===================================================

  const clearAll = () => {
    setSelected([]);
  };

  // ===================================================
  // SAVE AUDIENCE
  // ===================================================

  const save = () => {
    if (audience === "selected_people" && selected.length === 0) {
      Alert.alert("Select people", "Please select at least one person.");

      return;
    }

    if (typeof onSave === "function") {
      onSave({
        audience,
        selected_user_ids: audience === "selected_people" ? selected : [],
      });
    }

    onClose?.();
  };

  // ===================================================
  // RENDER USER ITEM
  // ===================================================

  const renderUser = ({ item: user }) => {
    const isSelected = selected.includes(user.user_id);

    return (
      <Pressable
        onPress={() => toggle(user)}
        className="flex-row items-center py-2.5 active:opacity-80"
      >
        <Avatar uri={user.profile_photo} name={user.name || user.username} size={40} />

        <View className="flex-1 ml-3">
          <Text className="text-white text-[14px] font-semibold" numberOfLines={1}>
            {user.name || user.username}
          </Text>

          <Text className="text-[#8493ab] text-[11px]" numberOfLines={1}>
            @{user.username}
          </Text>
        </View>

        {/* Selection Checkbox */}

        <View
          className={`w-6 h-6 rounded-full items-center justify-center border ${
            isSelected ? "bg-[#247cff] border-[#247cff]" : "border-[#5a6675]"
          }`}
        >
          {isSelected && <Ionicons name="checkmark" size={14} color="#fff" />}
        </View>
      </Pressable>
    );
  };

  // ===================================================
  // MAIN UI
  // ===================================================

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/60 justify-end" onPress={onClose}>
        {renderPressable({
          showPeople,
          setAudience,
          setShowPeople,
          audience,
          save,
          selected,
          setTab,
          tab,
          selectAll,
          loading,
          users,
          clearAll,
          renderUser,
        })}
      </Pressable>
    </Modal>
  );
}
