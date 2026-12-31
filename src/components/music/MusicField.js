import { useState } from "react";
import { Pressable, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import MusicPicker from "./MusicPicker";

export default function MusicField({ value, onChange, disabled }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        className="flex-row items-center rounded-2xl bg-[#15181E] px-4 py-3.5 mt-5"
      >
        <Ionicons name="musical-notes-outline" size={20} color="#fff" />
        <Text numberOfLines={1} className="flex-1 text-white text-[14px] font-semibold ml-3">
          {value ? `${value.title} · ${value.artist}` : "Add music"}
        </Text>
        <Ionicons name="chevron-forward" size={18} color="#858B98" />
      </Pressable>
      <MusicPicker visible={open} selected={value} onSelect={onChange} onClose={() => setOpen(false)} />
    </>
  );
}
