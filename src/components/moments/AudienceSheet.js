
import React, { useEffect, useState } from "react";

import {
  Modal,
  View,
  Text,
  Pressable,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { Avatar } from "../ui";

import { MomentsAPI } from "../../api/moments";

// =====================================================
// AUDIENCE OPTIONS
// =====================================================

const AUDIENCES = [
  ["connections", "My connections", "people-outline"],
  ["following", "People I follow", "person-add-outline"],
  ["followers", "My followers", "people-circle-outline"],
  ["selected_people", "Selected people", "list-outline"],
  ["only_me", "Only me", "lock-closed-outline"],
];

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
  const [audience, setAudience] = useState(
    initialAudience || "connections"
  );

  const [selected, setSelected] = useState(
    initialSelected || []
  );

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

      setSelected(
        Array.isArray(initialSelected)
          ? initialSelected
          : []
      );

      setShowPeople(
        initialAudience === "selected_people"
      );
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

        setUsers(
          Array.isArray(response?.users)
            ? response.users
            : []
        );
      } catch (error) {
        console.log(
          "Audience users error:",
          error?.message || error
        );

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
        return previous.filter(
          (id) => id !== user.user_id
        );
      }

      return [...previous, user.user_id];
    });
  };

  // ===================================================
  // SELECT ALL USERS
  // ===================================================

  const selectAll = () => {
    const ids = users
      .map((user) => user.user_id)
      .filter(Boolean);

    setSelected((previous) => {
      return [
        ...new Set([...previous, ...ids]),
      ].slice(0, 500);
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
    if (
      audience === "selected_people" &&
      selected.length === 0
    ) {
      Alert.alert(
        "Select people",
        "Please select at least one person."
      );

      return;
    }

    if (typeof onSave === "function") {
      onSave({
        audience,
        selected_user_ids:
          audience === "selected_people"
            ? selected
            : [],
      });
    }

    onClose?.();
  };

  // ===================================================
  // RENDER USER ITEM
  // ===================================================

  const renderUser = ({ item: user }) => {
    const isSelected = selected.includes(
      user.user_id
    );

    return (
      <Pressable
        onPress={() => toggle(user)}
        className="flex-row items-center py-2.5 active:opacity-80"
      >
        <Avatar
          uri={user.profile_photo}
          name={user.name || user.username}
          size={40}
        />

        <View className="flex-1 ml-3">
          <Text
            className="text-white text-[14px] font-semibold"
            numberOfLines={1}
          >
            {user.name || user.username}
          </Text>

          <Text
            className="text-[#8493ab] text-[11px]"
            numberOfLines={1}
          >
            @{user.username}
          </Text>
        </View>

        {/* Selection Checkbox */}

        <View
          className={`w-6 h-6 rounded-full items-center justify-center border ${
            isSelected
              ? "bg-[#247cff] border-[#247cff]"
              : "border-[#5a6675]"
          }`}
        >
          {isSelected && (
            <Ionicons
              name="checkmark"
              size={14}
              color="#fff"
            />
          )}
        </View>
      </Pressable>
    );
  };

  // ===================================================
  // MAIN UI
  // ===================================================

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 bg-black/60 justify-end"
        onPress={onClose}
      >
        <Pressable
          className="bg-[#0b1220] rounded-t-[28px] border-t border-white/10 px-4 pt-2 pb-8"
          style={{ maxHeight: "88%" }}
          onPress={() => {}}
        >
          {/* Drag Handle */}

          <View className="self-center w-9 h-1 rounded-full bg-white/20 my-3" />

          {/* ========================================= */}
          {/* AUDIENCE OPTIONS */}
          {/* ========================================= */}

          {!showPeople ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
            >
              <Text className="text-white text-[18px] font-extrabold mb-1">
                Who can see this?
              </Text>

              <Text className="text-[#8493ab] text-[12px] mb-4">
                Choose who this moment is shared with.
              </Text>

              {AUDIENCES.map(
                ([key, label, icon]) => (
                  <Pressable
                    key={key}
                    onPress={() => {
                      setAudience(key);

                      if (key === "selected_people") {
                        setShowPeople(true);
                      }
                    }}
                    className={`flex-row items-center p-3.5 rounded-2xl mb-2 active:opacity-80 ${
                      audience === key
                        ? "bg-[#102f4b] border border-[#247cff]"
                        : "bg-white/4 border border-white/6"
                    }`}
                  >
                    <Ionicons
                      name={icon}
                      size={20}
                      color={
                        audience === key
                          ? "#6aa8ff"
                          : "#8f9bb0"
                      }
                    />

                    <Text
                      className={`flex-1 ml-3 text-[15px] font-medium ${
                        audience === key
                          ? "text-white"
                          : "text-[#d9e1eb]"
                      }`}
                    >
                      {label}
                    </Text>

                    {audience === key && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color="#247cff"
                      />
                    )}
                  </Pressable>
                )
              )}

              {/* Done Button */}

              <Pressable
                onPress={save}
                className="mt-4 h-12 rounded-2xl bg-[#247cff] items-center justify-center active:opacity-80"
              >
                <Text className="text-white font-bold text-[14px]">
                  Done
                </Text>
              </Pressable>
            </ScrollView>
          ) : (
            <>
              {/* ===================================== */}
              {/* SELECT PEOPLE HEADER */}
              {/* ===================================== */}

              <View className="flex-row items-center mb-3">
                <Pressable
                  onPress={() => setShowPeople(false)}
                  hitSlop={8}
                >
                  <Ionicons
                    name="chevron-back"
                    size={22}
                    color="#fff"
                  />
                </Pressable>

                <Text className="ml-2 text-white text-[17px] font-extrabold">
                  Select people
                </Text>

                <View className="flex-1" />

                <Text className="text-[#8fb4ff] text-[12px] font-bold">
                  {selected.length} selected
                </Text>
              </View>

              {/* ===================================== */}
              {/* CONNECTION TABS */}
              {/* ===================================== */}

              <View style={{ flexDirection: "row", marginBottom: 12, padding: 5, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.075)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", shadowColor: "#7aa7ff", shadowOpacity: 0.12, shadowRadius: 10, elevation: 4 }}>
                {["connections", "following", "followers"].map((value) => (
                  <Pressable
                    key={value}
                    onPress={() => setTab(value)}
                    style={{ flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: "center", backgroundColor: tab === value ? "rgba(36,124,255,0.48)" : "rgba(255,255,255,0.035)", borderWidth: tab === value ? 1 : 0, borderColor: "rgba(143,190,255,0.55)" }}
                  >
                    <Text style={{ color: tab === value ? "#fff" : "#aebbd0", fontSize: 12, fontWeight: "700", textTransform: "capitalize" }}>
                      {value}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* ===================================== */}
              {/* SELECT ALL / CLEAR ALL */}
              {/* ===================================== */}

              <View className="flex-row gap-2 mb-2">
                <Pressable
                  onPress={selectAll}
                  disabled={loading || users.length === 0}
                  className="px-3 h-8 rounded-full bg-[#247cff]/20 border border-[#247cff]/40 items-center justify-center"
                >
                  <Text className="text-[#8fb4ff] text-[11px] font-bold">
                    Select All
                  </Text>
                </Pressable>

                <Pressable
                  onPress={clearAll}
                  className="px-3 h-8 rounded-full bg-white/8 border border-white/12 items-center justify-center"
                >
                  <Text className="text-[#d9e1eb] text-[11px] font-bold">
                    Clear All
                  </Text>
                </Pressable>
              </View>

              {/* ===================================== */}
              {/* USERS LIST */}
              {/* ===================================== */}

              {loading ? (
                <ActivityIndicator
                  color="#247cff"
                  className="mt-8"
                />
              ) : (
                <FlatList
                  data={users}
                  keyExtractor={(user) =>
                    String(user.user_id)
                  }

                  // IMPORTANT FIX:
                  // Re-render list when selected changes.
                  extraData={selected}

                  style={{ maxHeight: 340 }}

                  keyboardShouldPersistTaps="handled"

                  ListEmptyComponent={
                    <Text className="text-[#71809a] text-center mt-8 text-[12px]">
                      No users in this list.
                    </Text>
                  }

                  renderItem={renderUser}
                />
              )}

              {/* ===================================== */}
              {/* SAVE SELECTION */}
              {/* ===================================== */}

              <Pressable
                onPress={() => {
                  if (selected.length === 0) {
                    Alert.alert(
                      "Select people",
                      "Please select at least one person."
                    );

                    return;
                  }

                  setAudience("selected_people");

                  save();
                }}
                className="mt-3 h-12 rounded-2xl bg-[#247cff] items-center justify-center active:opacity-80"
              >
                <Text className="text-white font-bold">
                  Save selection
                </Text>
              </Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
