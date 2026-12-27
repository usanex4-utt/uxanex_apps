import { Modal, View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const OPTIONS = [
  {
    type: "reel",
    label: "Reel",
    subtitle: "Share a short video",
    icon: "film-outline",
    color: "#60A5FA",
    tile: "#173B5B",
  },
  {
    type: "post",
    label: "Post",
    subtitle: "Share your moments",
    icon: "images-outline",
    color: "#F472B6",
    tile: "#51213F",
  },
  {
    type: "moment",
    label: "Moment",
    subtitle: "Your thoughts",
    icon: "aperture-outline",
    color: "#A78BFA",
    tile: "#30234F",
  },
  {
    type: "edit-profile",
    label: "Edit Profile",
    subtitle: "Update your profile",
    icon: "person-circle-outline",
    color: "#34D399",
    tile: "#174B3D",
  },
];

export default function CreateSheet({ visible, onClose, onPick }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/65 justify-end" onPress={onClose}>
        <Pressable
          className="bg-[#191A1F] rounded-t-[38px] border-t border-white/10 px-5 pt-3 pb-7"
          onPress={() => {}}
        >
          <View className="w-[44px] h-[6px] rounded-full bg-[#626775] self-center mb-5" />
          <View className="flex-row items-center justify-between mb-5">
            <View className="flex-1 pr-3">
              <Text className="text-white text-[27px] font-extrabold tracking-tight">Create</Text>
              <Text className="text-[#9296A3] text-[13px] mt-1">
                Share a little piece of your world.
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="w-10 h-10 rounded-full bg-[#252832] items-center justify-center"
            >
              <Ionicons name="close" size={25} color="#fff" />
            </Pressable>
          </View>
          <Text className="text-[#9296A3] text-[11px] font-bold tracking-[2px] mb-3">
            CHOOSE WHAT TO CREATE
          </Text>
          <View className="flex-row flex-wrap justify-between">
            {OPTIONS.map((o) => (
              <Pressable
                key={o.type}
                onPress={() => onPick(o.type)}
                className="w-[48.5%] h-[106px] mb-3 rounded-[20px] bg-[#20222D] border border-[#343746] px-3 py-3 justify-between"
              >
                <View
                  className="w-10 h-10 rounded-[13px] items-center justify-center"
                  style={{ backgroundColor: o.tile }}
                >
                  <Ionicons name={o.icon} size={23} color={o.color} />
                </View>
                <View>
                  <Text className="text-white text-[15px] font-bold">{o.label}</Text>
                  <Text className="text-[#9296A3] text-[10px] mt-0.5" numberOfLines={1}>
                    {o.subtitle}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
          <View className="border-t border-[#34343D] pt-3 mt-1 flex-row items-center justify-center">
            <Ionicons name="sparkles" size={16} color="#A78BFA" />
            <Text className="text-[#9296A3] text-[12px] ml-2">
              Every moment deserves to be shared.
            </Text>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
