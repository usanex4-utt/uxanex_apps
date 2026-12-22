
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  Modal,
  ScrollView,
  Animated,
  Easing,
  Platform,
  Linking,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { absUrl } from "../../api/client";
import { fmt } from "../../lib/fmt";

const cleanUrl = (t) =>
  String(t || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");

// ==================================================
// PLATFORM SHADOW HELPER
// ==================================================

const getGlowShadow = (size = 9) =>
  Platform.select({
    web: {
      boxShadow: `0px 0px ${size}px rgba(22, 133, 255, 1)`,
    },
    default: {
      shadowColor: "#1685ff",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 1,
      shadowRadius: size,
      elevation: 8,
    },
  });

// ==================================================
// LINK CHIP
// ==================================================

const LinkChip = ({ icon, text }) => {
  const display = cleanUrl(text);

  if (!display) return null;

  return (
    <View className="flex-row items-center px-2.5 h-7 rounded-full bg-brand/10 border border-brand/25">
      <Ionicons name={icon} size={11} color="#6aa8ff" />

      <Text
        className="text-brandLight text-[11px] font-semibold ml-1.5"
        numberOfLines={1}
        style={{ maxWidth: 130 }}
      >
        {display}
      </Text>
    </View>
  );
};

// ==================================================
// PROFILE LINKS
// ==================================================

const LinksRow = ({ website, instagram, social }) => {
  const items = [];

  if (website && cleanUrl(website)) {
    items.push({ text: website });
  }

  if (instagram && cleanUrl(instagram)) {
    items.push({ text: instagram });
  }

  if (social && cleanUrl(social)) {
    items.push({ text: social });
  }

  if (!items.length) return null;

  return (
    <View className="w-full mt-3">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 8,
        }}
      >
        {items.map((item, index) => (
          <Pressable
            key={`${item.text}-${index}`}
            onPress={() => {
              const url = cleanUrl(item.text);
              if (url) {
                Linking.openURL(
                  /^https?:\/\//i.test(url)
                    ? url
                    : `https://${url}`
                );
              }
            }}
            className="items-center justify-center active:opacity-60"
          >
            <Text
              numberOfLines={1}
              className="text-[#1685FF] text-[12px] font-medium"
            >
              {item.text.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
};


// ==================================================
// PROFILE STAT
// ==================================================

const Stat = ({ n, l, last, onPress }) => (
  <Pressable
    onPress={onPress}
    className="flex-1 items-center py-2 active:opacity-60"
  >
    <Text className="text-white text-[19px] font-extrabold tracking-tight">
      {fmt(n)}
    </Text>

    <Text className="text-[#71809a] text-[11px] mt-0.5">
      {l}
    </Text>
  </Pressable>
);

// ==================================================
// PROFILE STATS
// ==================================================

export const ProfileStats = ({
  stats,
  onPressFollowers,
  onPressConnected,
  onPressFollowing,
  onPressPosts,
}) => (
  <View className="flex-row mx-4  rounded-3xl bg-black border-0">
    <Stat
      n={stats.followers}
      l="Followers"
      onPress={onPressFollowers}
    />

    <Stat
      n={stats.connected}
      l="Connected"
      onPress={onPressConnected}
    />

    <Stat
      n={stats.following}
      l="Following"
      onPress={onPressFollowing}
    />

    <Stat
      n={stats.posts}
      l="Posts"
      last
      onPress={onPressPosts}
    />
  </View>
);

// ==================================================
// ELECTRIC LIGHTNING EFFECT
// ==================================================

const ElectricSide = ({ side, glow }) => {
  const isLeft = side === "left";

  const segments = [
    { top: 25, offset: 3, width: 24, rotate: isLeft ? "-24deg" : "24deg" },
    { top: 36, offset: 9, width: 17, rotate: isLeft ? "32deg" : "-32deg" },
    { top: 48, offset: 2, width: 25, rotate: isLeft ? "-30deg" : "30deg" },
    { top: 61, offset: 9, width: 17, rotate: isLeft ? "28deg" : "-28deg" },
    { top: 73, offset: 2, width: 24, rotate: isLeft ? "-22deg" : "22deg" },
    { top: 84, offset: 10, width: 15, rotate: isLeft ? "30deg" : "-30deg" },
  ];

  return (
    <View
      style={{
        pointerEvents: "none",
        position: "absolute",
        top: 0,
        bottom: 0,
        width: 34,
        [isLeft ? "left" : "right"]: 0,
      }}
    >
      {segments.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            top: s.top,
            [isLeft ? "left" : "right"]: s.offset,
            width: s.width,
            height: i % 2 === 0 ? 3 : 2,
            borderRadius: 5,
            backgroundColor:
              i % 2 === 0 ? "#38bdf8" : "#bfdbfe",

            ...getGlowShadow(9),

            opacity: glow,
            transform: [
              { rotate: s.rotate },
              {
                scaleX: glow.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.25, 1.35],
                }),
              },
            ],
          }}
        />
      ))}

      {/* Bright electric sparks */}

      {[0, 1, 2, 3].map((i) => (
        <Animated.View
          key={`spark-${i}`}
          style={{
            position: "absolute",
            top: 30 + i * 16,
            [isLeft ? "left" : "right"]:
              i % 2 === 0 ? 0 : 20,
            width: i % 2 === 0 ? 5 : 3,
            height: i % 2 === 0 ? 5 : 3,
            borderRadius: 10,
            backgroundColor: "#e0f2fe",

            ...getGlowShadow(10),

            opacity: glow,
            transform: [
              {
                scale: glow.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.2, 1.8],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
};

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

  const followLabel = following
    ? "Following"
    : isFollowedBy
      ? "Follow back"
      : "Follow";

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

      <Pressable
        onPress={momentGroup?.moments?.length ? onMomentPress : (isMe ? onChangePhoto : () => setShowProfilePhoto(true))}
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
              colors={[
                "#FFFFFF",
                "#C9D3FF",
                "#343B9A",
                "#020662",
                "#111A79",
                "#FFFFFF",
              ]}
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
                backgroundColor: momentGroup?.moments?.length
                  ? "#68717E"
                  : "transparent",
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

        {/* Camera button */}

        {isMe && (
          <View
            className="absolute bottom-1 w-8 h-8 rounded-full bg-brand items-center justify-center border-[3px] border-[#050b18]"
            style={{ right: 22 }}
          >
            <Ionicons
              name="camera"
              size={14}
              color="#fff"
            />
          </View>
        )}
      </Pressable>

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
          style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.28)" }}
        >
          <BlurView
            intensity={Platform.OS === "web" ? 18 : 75}
            tint="dark"
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          />
          <Pressable
            onPress={() => { }}
            style={{ width: "88%", maxWidth: 420, alignItems: "center", justifyContent: "center" }}
          >
            {u?.profile_photo ? (
              <Image
                source={{ uri: absUrl(u.profile_photo) }}
                resizeMode="contain"
                style={{ width: "100%", aspectRatio: 1, borderRadius: 18 }}
              />
            ) : (
              <View style={{ width: 240, height: 240, borderRadius: 120, backgroundColor: "#0d1729", alignItems: "center", justifyContent: "center" }}>
                <Text className="text-white text-7xl font-extrabold">
                  {(u?.name || "U").charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </Pressable>
          <Pressable
            onPress={() => setShowProfilePhoto(false)}
            accessibilityLabel="Close profile photo"
            style={{ position: "absolute", top: 54, right: 22, width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="close" size={25} color="#fff" />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Name */}

      <Text
        className="text-white text-[24px] font-extrabold tracking-tight mt-4"
        numberOfLines={1}
      >
        {u?.name}
      </Text>

      {/* Username + ID */}

      <View className="flex-row items-center mt-1.5 px-3 py-1 rounded-full bg-white/6 border border-white/10">
        <Text
          className="text-[#9aa7bb] text-[12px]"
          numberOfLines={1}
        >
          @{u?.username}
        </Text>

        {u?.user_id ? (
          <Text
            className="text-[#5d6a80] text-[12px] ml-2"
            numberOfLines={1}
          >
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
            onPress={() => Linking.openURL(
              /^https?:\/\//i.test(u.website) ? u.website : `https://${u.website}`
            )}
            className="flex-row items-center justify-center h-7 px-2 rounded-xl bg-[#191C24] border border-[#343945] gap-1 active:opacity-60"
          >
            <Ionicons name="globe-outline" size={13} color="#1685FF" />
            <Text className="text-[#1685FF] text-[10px] font-semibold">Website</Text>
          </Pressable>
        ) : null}

        {u?.instagram ? (
          <Pressable
            onPress={() => Linking.openURL(
              /^https?:\/\//i.test(u.instagram) ? u.instagram : `https://${u.instagram}`
            )}
            className="flex-row items-center justify-center h-7 px-2 rounded-xl bg-[#191C24] border border-[#343945] gap-1 active:opacity-60"
          >
            <Ionicons name="logo-instagram" size={13} color="#E879B9" />
            <Text className="text-[#E879B9] text-[10px] font-semibold">Instagram</Text>
          </Pressable>
        ) : null}

        {u?.social_link ? (
          <Pressable
            onPress={() => Linking.openURL(
              /^https?:\/\//i.test(u.social_link) ? u.social_link : `https://${u.social_link}`
            )}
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
            <Text className="text-white text-[10px] font-bold ml-1.5">
              Edit profile
            </Text>
          </Pressable>

          <Pressable
            onPress={onShare}
            className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#343945] flex-row items-center justify-center active:opacity-75"
          >
            <Ionicons name="share-social-outline" size={16} color="#fff" />
            <Text className="text-white text-[10px] font-bold ml-1.5">
              Share
            </Text>
          </Pressable>

          <Pressable
            onPress={onAnalysis}
            className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#343945] flex-row items-center justify-center active:opacity-75"
          >
            <Ionicons name="stats-chart-outline" size={16} color="#fff" />
            <Text className="text-white text-[10px] font-bold ml-1.5">
              Analysis
            </Text>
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
            <Text className="text-white text-[12px] font-bold ml-1.5">
              {followLabel}
            </Text>
          </Pressable>

          {connectionStatus === "connected" ? (
            <Pressable
              onPress={onMessage}
              accessibilityLabel="Message"
              className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#414651] flex-row items-center justify-center active:opacity-75"
            >
              <Ionicons name="chatbubble-outline" size={15} color="#fff" />
              <Text className="text-white text-[12px] font-bold ml-1.5">
                Message
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={connectionStatus === "pending_sent" ? onCancel : onConnect}
              className="flex-1 h-11 rounded-[15px] bg-[#191C24] border border-[#414651] flex-row items-center justify-center active:opacity-75"
            >
              <Ionicons
                name={connectionStatus === "pending_sent"
                  ? "time-outline"
                  : "person-add-outline"}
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
