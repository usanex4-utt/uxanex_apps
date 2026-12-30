import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  Modal,
  Animated,
  Easing,
  Platform,
  Linking,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { absUrl } from "../../api/client";
import { renderDpWithElectric } from "./profileHero/renderDpWithElectric";
export { ProfileStats } from "./profileHero/helpers";

// ==================================================
// PROFILE HERO
// ==================================================

export const ProfileHero = ({
  u,
  isMe,
  following,
  isFollowedBy,
  onEdit,
  onShare,
  onAnalysis,
  onFollow,
  onChangePhoto,
  onMessage,
  connectionStatus = "none",
  onConnect,
  onCancel,
  animationKey,
  showAiSpirit = false,
  onOpenAiSpirit,
  momentGroup,
  onMomentPress,
}) => {
  const size = 104;
  const [showProfilePhoto, setShowProfilePhoto] = useState(false);

  const glow = useRef(new Animated.Value(0)).current;

  const followLabel = following ? "Following" : isFollowedBy ? "Follow back" : "Follow";

  // ==================================================
  // ELECTRIC ANIMATION
  // ==================================================

  useEffect(() => {
    if (!animationKey) return;

    glow.stopAnimation();
    glow.setValue(0);

    const animation = Animated.sequence([
      Animated.timing(glow, {
        toValue: 1,
        duration: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),

      Animated.delay(90),

      Animated.timing(glow, {
        toValue: 0.65,
        duration: 180,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: Platform.OS !== "web",
      }),

      Animated.timing(glow, {
        toValue: 1,
        duration: 130,
        easing: Easing.out(Easing.ease),
        useNativeDriver: Platform.OS !== "web",
      }),

      Animated.delay(100),

      Animated.timing(glow, {
        toValue: 0,
        duration: 650,
        easing: Easing.out(Easing.ease),
        useNativeDriver: Platform.OS !== "web",
      }),
    ]);

    animation.start();

    return () => {
      animation.stop();
    };
  }, [animationKey, glow]);

  return (
    <View className="items-center px-5 pt-2 pb-6 overflow-hidden">
      {/* Background blobs */}

      <View
        className="absolute -top-24 -left-16 w-64 h-64 rounded-full bg-[#1685ff]/15"
        style={{ pointerEvents: "none" }}
      />

      <View
        className="absolute -top-16 -right-20 w-56 h-56 rounded-full bg-[#7a5cff]/12"
        style={{ pointerEvents: "none" }}
      />

      {/* DP with electric lightning */}

      {renderDpWithElectric({
        momentGroup,
        onMomentPress,
        isMe,
        onChangePhoto,
        setShowProfilePhoto,
        glow,
        size,
        u,
      })}

      {/* Full-screen profile photo preview */}
      <Modal
        visible={showProfilePhoto && !isMe}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowProfilePhoto(false)}
      >
        <Pressable
          onPress={() => setShowProfilePhoto(false)}
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(0,0,0,0.28)",
          }}
        >
          <BlurView
            intensity={Platform.OS === "web" ? 18 : 75}
            tint="dark"
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          />
          <Pressable
            onPress={() => {}}
            style={{ width: "88%", maxWidth: 420, alignItems: "center", justifyContent: "center" }}
          >
            {u?.profile_photo ? (
              <Image
                source={{ uri: absUrl(u.profile_photo) }}
                resizeMode="contain"
                style={{ width: "100%", aspectRatio: 1, borderRadius: 18 }}
              />
            ) : (
              <View
                style={{
                  width: 240,
                  height: 240,
                  borderRadius: 120,
                  backgroundColor: "#0d1729",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text className="text-white text-7xl font-extrabold">
                  {(u?.name || "U").charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </Pressable>
          <Pressable
            onPress={() => setShowProfilePhoto(false)}
            accessibilityLabel="Close profile photo"
            style={{
              position: "absolute",
              top: 54,
              right: 22,
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: "rgba(0,0,0,0.65)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="close" size={25} color="#fff" />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Name */}

      <Text className="text-white text-[24px] font-extrabold tracking-tight mt-4" numberOfLines={1}>
        {u?.name}
      </Text>

      {/* Username + ID */}

      <View className="flex-row items-center mt-1.5 px-3 py-1 rounded-full bg-white/6 border border-white/10">
        <Text className="text-[#9aa7bb] text-[12px]" numberOfLines={1}>
          @{u?.username}
        </Text>

        {u?.user_id ? (
          <Text className="text-[#5d6a80] text-[12px] ml-2" numberOfLines={1}>
            ID {u.user_id}
          </Text>
        ) : null}
      </View>

      {/* Bio */}

      <Text className="text-[#b4c0d3] text-[14px] leading-[21px] text-center mt-4 px-2">
        {u?.bio || "No bio available."}
      </Text>

      {/* Links */}

      <View className="flex-row items-center justify-center gap-2 mt-3">
        {u?.website ? (
          <Pressable
            onPress={() =>
              Linking.openURL(/^https?:\/\//i.test(u.website) ? u.website : `https://${u.website}`)
            }
            className="flex-row items-center justify-center h-7 px-2 rounded-xl bg-[#191C24] border border-[#343945] gap-1 active:opacity-60"
          >
            <Ionicons name="globe-outline" size={13} color="#1685FF" />
            <Text className="text-[#1685FF] text-[10px] font-semibold">Website</Text>
          </Pressable>
        ) : null}

        {u?.instagram ? (
          <Pressable
            onPress={() =>
              Linking.openURL(
                (u.instagram.startsWith("http://") || u.instagram.startsWith("https://")) ? u.instagram : `https://www.instagram.com/${u.instagram.replace(/^@/, "")}`,
              )
            }
            className="flex-row items-center justify-center h-7 px-2 rounded-xl bg-[#191C24] border border-[#343945] gap-1 active:opacity-60"
          >
            <Ionicons name="logo-instagram" size={13} color="#E879A8" />
            <Text className="text-[#E879A8] text-[10px] font-semibold">Instagram</Text>
          </Pressable>
        ) : null}

        {u?.social_link ? (
          <Pressable
            onPress={() =>
              Linking.openURL(
                /^https?:\/\//i.test(u.social_link) ? u.social_link : `https://${u.social_link}`,
              )
            }
            className="flex-row items-center justify-center h-7 px-2 rounded-xl bg-[#191C24] border border-[#343945] gap-1 active:opacity-60"
          >
            <Ionicons name="link-outline" size={13} color="#a9ff08" />
            <Text className="text-[#a9ff08] text-[10px] font-semibold">Social</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Actions */}

      {isMe ? (
        <View className="flex-row gap-2.5 mt-3 w-full">
          <Pressable
            onPress={onEdit}
            className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#343945] flex-row items-center justify-center active:opacity-75"
            style={{ elevation: 2 }}
          >
            <Ionicons name="create-outline" size={16} color="#fff" />
            <Text className="text-white text-[10px] font-bold ml-1.5">Edit profile</Text>
          </Pressable>

          <Pressable
            onPress={onShare}
            className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#343945] flex-row items-center justify-center active:opacity-75"
          >
            <Ionicons name="share-social-outline" size={16} color="#fff" />
            <Text className="text-white text-[10px] font-bold ml-1.5">Share</Text>
          </Pressable>

          <Pressable
            onPress={onAnalysis}
            className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#343945] flex-row items-center justify-center active:opacity-75"
          >
            <Ionicons name="stats-chart-outline" size={16} color="#fff" />
            <Text className="text-white text-[10px] font-bold ml-1.5">Analysis</Text>
          </Pressable>
        </View>
      ) : (
        <View className="flex-row gap-2.5 mt-3 w-full">
          <Pressable
            onPress={onFollow}
            className="flex-1 h-11 rounded-[15px] flex-row items-center justify-center active:opacity-75"
            style={{
              backgroundColor: following ? "#191C24" : "#1685FF",
              borderWidth: 1,
              borderColor: following ? "#414651" : "#1685FF",
            }}
          >
            <Ionicons
              name={following ? "checkmark" : "person-add-outline"}
              size={15}
              color="#fff"
            />
            <Text className="text-white text-[12px] font-bold ml-1.5">{followLabel}</Text>
          </Pressable>

          {connectionStatus === "connected" ? (
            <Pressable
              onPress={onMessage}
              accessibilityLabel="Message"
              className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#414651] flex-row items-center justify-center active:opacity-75"
            >
              <Ionicons name="chatbubble-outline" size={15} color="#fff" />
              <Text className="text-white text-[12px] font-bold ml-1.5">Message</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={connectionStatus === "pending_sent" ? onCancel : onConnect}
              className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#414651] flex-row items-center justify-center active:opacity-75"
            >
              <Ionicons
                name={connectionStatus === "pending_sent" ? "time-outline" : "person-add-outline"}
                size={15}
                color="#fff"
              />
              <Text className="text-white text-[12px] font-bold ml-1.5">
                {connectionStatus === "pending_sent" ? "Requested" : "Connect"}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
};
