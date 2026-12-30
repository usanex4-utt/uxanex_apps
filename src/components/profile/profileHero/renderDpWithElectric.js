import { View, Text, Image, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { absUrl } from "../../../api/client";
import { ElectricSide } from "./ElectricSide";

export function renderDpWithElectric({
  momentGroup,
  onMomentPress,
  isMe,
  onChangePhoto,
  setShowProfilePhoto,
  glow,
  size,
  u,
}) {
  return (
    <Pressable
      onPress={
        momentGroup?.moments?.length
          ? onMomentPress
          : isMe
            ? onChangePhoto
            : () => setShowProfilePhoto(true)
      }
      className="items-center justify-center active:opacity-90"
      style={{ width: 164, height: 112 }}
    >
      <ElectricSide side="left" glow={glow} />
      <ElectricSide side="right" glow={glow} />

      {/* Avatar */}

      <View
        style={{
          width: size + 10,
          height: size + 10,
          padding: momentGroup?.moments?.length ? 3 : 0,
          backgroundColor: momentGroup?.moments?.length
            ? momentGroup.has_unviewed
              ? "#020662"
              : "#68717E"
            : "transparent",
        }}
        className="rounded-full overflow-hidden"
      >
        {momentGroup?.moments?.length && momentGroup.has_unviewed ? (
          <LinearGradient
            colors={["#FFFFFF", "#C9D3FF", "#343B9A", "#020662", "#111A79", "#FFFFFF"]}
            locations={[0, 0.22, 0.43, 0.68, 0.88, 1]}
            start={{ x: 0.05, y: 0 }}
            end={{ x: 0.95, y: 1 }}
            style={{ flex: 1, padding: 2.5 }}
            className="rounded-full overflow-hidden"
          >
            {u?.profile_photo ? (
              <Image
                source={{ uri: absUrl(u.profile_photo) }}
                style={{ width: "100%", height: "100%" }}
                className="rounded-full border-2 border-[#050b18]"
              />
            ) : (
              <View
                style={{ flex: 1, backgroundColor: "#0d1729" }}
                className="rounded-full border-2 border-[#050b18] items-center justify-center"
              >
                <Text className="text-white text-4xl font-extrabold">
                  {(u?.name || "U").charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </LinearGradient>
        ) : (
          <View
            style={{
              flex: 1,
              padding: momentGroup?.moments?.length ? 2.5 : 0,
              backgroundColor: momentGroup?.moments?.length ? "#68717E" : "transparent",
            }}
            className="rounded-full overflow-hidden"
          >
            {u?.profile_photo ? (
              <Image
                source={{ uri: absUrl(u.profile_photo) }}
                style={{ width: "100%", height: "100%" }}
                className="rounded-full border-[3px] border-[#050b18]"
              />
            ) : (
              <View
                style={{ flex: 1, backgroundColor: "#0d1729" }}
                className="rounded-full border-[3px] border-[#050b18] items-center justify-center"
              >
                <Text className="text-white text-4xl font-extrabold">
                  {(u?.name || "U").charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      {isMe ? (
        <Pressable
          onPress={onChangePhoto}
          accessibilityRole="button"
          accessibilityLabel="Add profile picture"
          hitSlop={8}
          className="absolute items-center justify-center rounded-full bg-[#17191D] border-2 border-white"
          style={{ width: 29, height: 29, right: 17, bottom: 2, zIndex: 3 }}
        >
          <Ionicons name="add" size={19} color="#FFFFFF" />
        </Pressable>
      ) : null}

    </Pressable>
  );
}
