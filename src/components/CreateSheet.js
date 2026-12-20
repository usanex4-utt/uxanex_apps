import React from "react";
import { Modal, View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const OPTIONS = [
  { type: "reel", label: "Reel", icon: "film-outline" },
  { type: "post", label: "Post", icon: "images-outline" },
  { type: "moment", label: "Moment", icon: "aperture-outline" },
  { type: "edit-profile", label: "Edit Profile", icon: "person-circle-outline" },
];

export default function CreateSheet({ visible, onClose, onPick }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/65 justify-end" onPress={onClose}>
        <Pressable className="bg-[#1A1A1A] rounded-t-3xl border-t border-white/10 px-3.5 pt-2.5 pb-8" onPress={() => {}}>
          <View className="w-12 h-1 rounded-full bg-[#718096] self-center mb-3.5" />
          <View className="h-[42px] items-center justify-center mb-3">
            <Text className="text-white text-[18px] font-bold">Create</Text>
            <Pressable onPress={onClose} className="absolute right-0 w-9 h-9 items-center justify-center">
              <Ionicons name="close" size={26} color="#fff" />
            </Pressable>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {OPTIONS.map((o) => (
              <Pressable key={o.type} onPress={() => onPick(o.type)}
                className="w-[48.5%] min-h-[92px] items-center justify-center gap-2 rounded-2xl bg-[#242424]">
                <Ionicons name={o.icon} size={36} color="#fff" />
                <Text className="text-white text-[12px] font-semibold" numberOfLines={1}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}