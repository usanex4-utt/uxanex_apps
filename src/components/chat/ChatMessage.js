
import React, { memo, useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  Linking,
  Modal,
  PanResponder,
  Animated,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { Audio, Video, ResizeMode } from "expo-av";

import { absUrl } from "../../api/client";
import { Avatar } from "../ui";
import { hhmm } from "./chatUtils";

// =====================================================
// CHAT HEADER
// =====================================================

const Header = ({ peer, name }) => (
  <View className="items-center pt-8 pb-5">

    <View className="p-1 rounded-full border border-white/10 bg-white/4">
      <Avatar
        uri={peer?.profile_photo}
        name={name}
        size={72}
      />
    </View>

    <Text className="text-white text-[18px] font-extrabold mt-3">
      {name}
    </Text>

    {peer?.username ? (
      <Text className="text-[#8493ab] text-[12px] mt-0.5">
        @{peer.username}
      </Text>
    ) : null}

    <View className="flex-row items-center mt-4 px-3.5 py-1.5 rounded-full bg-[#151e2f] border border-white/5">

      <Ionicons
        name="lock-closed"
        size={11}
        color="#8bb8ff"
      />

      <Text className="text-[#9fb0c9] text-[11px] ml-1.5">
        Your private conversation starts here
      </Text>

    </View>
  </View>
);

// =====================================================
// DATE SEPARATOR
// =====================================================

const DateSeparator = ({ label }) => (
  <View className="items-center py-3">

    <Text className="text-[#9fb0c9] text-[11px] font-medium bg-[#121b2d] border border-white/5 px-4 py-1 rounded-full overflow-hidden">
      {label}
    </Text>

  </View>
);

// =====================================================
// TYPING INDICATOR
// =====================================================

const TypingIndicator = () => (
  <View className="px-4 pb-1.5">

    <View className="self-start flex-row items-center px-3 py-1.5 rounded-full bg-[#121b2d] border border-white/5">

      <View className="flex-row gap-1">

        <View className="w-1.5 h-1.5 rounded-full bg-[#8bb8ff]" />

        <View className="w-1.5 h-1.5 rounded-full bg-[#8bb8ff]/70" />

        <View className="w-1.5 h-1.5 rounded-full bg-[#8bb8ff]/40" />

      </View>

      <Text className="text-[#8493ab] text-[11px] ml-2">
        typing
      </Text>

    </View>

  </View>
);

// =====================================================
// EMOJI PICKER
// =====================================================

const EmojiPicker = ({ emojis = [], onPick }) => (
  <View
    className="bg-[#0c1322] border-t border-white/5 px-2 py-2 flex-row flex-wrap"
    style={{ maxHeight: 200 }}
  >

    {emojis.map((emoji, index) => (
      <Pressable
        key={`${emoji}-${index}`}
        onPress={() => onPick?.(emoji)}
        className="w-[12.5%] items-center py-1.5 active:opacity-60"
      >
        <Text style={{ fontSize: 24 }}>
          {emoji}
        </Text>
      </Pressable>
    ))}

  </View>
);


// =====================================================
// AUDIO PLAYER
// =====================================================

const AudioPlayer = ({ uri }) => {
  const soundRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }
    };
  }, []);

  const togglePlayback = async () => {
    if (isLoading || !uri) return;

    setIsLoading(true);

    try {
      if (!soundRef.current) {
        const { sound } = await Audio.Sound.createAsync(
          { uri },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded) {
              setIsPlaying(status.isPlaying);
            }
          }
        );

        soundRef.current = sound;
      } else {
        const status = await soundRef.current.getStatusAsync();

        if (status.isPlaying) {
          await soundRef.current.pauseAsync();
        } else {
          if (status.didJustFinish) {
            await soundRef.current.setPositionAsync(0);
          }
          await soundRef.current.playAsync();
        }
      }
    } catch (error) {
      console.warn("Audio playback failed:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Pressable
      onPress={togglePlayback}
      className="flex-row items-center mb-1.5 pr-4 py-3 pl-3 rounded-xl bg-black/20 active:opacity-70"
    >
      <Ionicons
        name={
          isLoading
            ? "hourglass-outline"
            : isPlaying
              ? "pause-circle"
              : "play-circle"
        }
        size={30}
        color="#bcd4ff"
      />

      <Text className="text-[#dbe8ff] text-[13px] font-semibold ml-2">
        {isLoading
          ? "Loading..."
          : isPlaying
            ? "Pause audio"
            : "Play audio"}
      </Text>
    </Pressable>
  );
};

// =====================================================
// MESSAGE COMPONENT
// =====================================================

const Message = memo(
  function Message({ message: m, replyMessage, me, onDelete, onReply, onJumpToMessage, highlighted, onSelect, isSelected, isSelectionMode,}) {
  
            const swipeX = useRef(new Animated.Value(0)).current;
    const highlightX = useRef(new Animated.Value(0)).current;

useEffect(() => {
  if (!highlighted) return;

  Animated.sequence([
    Animated.timing(highlightX, {
      toValue: 5,
      duration: 100,
      useNativeDriver: true,
    }),
    Animated.timing(highlightX, {
      toValue: -5,
      duration: 100,
      useNativeDriver: true,
    }),
    Animated.timing(highlightX, {
      toValue: 0,
      duration: 100,
      useNativeDriver: true,
    }),
  ]).start();
}, [highlighted]);

    const resetSwipe = () => {
      Animated.spring(swipeX, {
        toValue: 0,
        useNativeDriver: true,
        speed: 20,
        bounciness: 6,
      }).start();
    };

    const swipeResponder = React.useMemo(
      () =>
        PanResponder.create({
          onMoveShouldSetPanResponderCapture: (_, gesture) =>
            gesture.dx > 8 &&
            Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15,

          onMoveShouldSetPanResponder: (_, gesture) =>
            gesture.dx > 8 &&
            Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15,

          onPanResponderTerminationRequest: () => false,

          onPanResponderMove: (_, gesture) => {
            swipeX.setValue(Math.max(0, Math.min(gesture.dx, 80)));
          },

          onPanResponderRelease: (_, gesture) => {
            if (
              gesture.dx >= 45 &&
              Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15
            ) {
              onReply?.(m);
            }
            resetSwipe();
          },

          onPanResponderTerminate: () => resetSwipe(),
        }),
      [m, onReply, swipeX]
    );
    const [imageViewerOpen, setImageViewerOpen] = useState(false);

    if (!m) return null;

    
    const mine =
      m.sender_id != null &&
      (me?.db_id ?? me?.id) != null &&
      String(m.sender_id) === String(me.db_id ?? me.id);
    

    const url = m.media_url
      ? absUrl(m.media_url)
      : null;

    const hasMedia =
      !!m.media_url &&
      (m.media_type === "image" || m.media_type === "video");

    const openMedia = () => {
      if (url) {
        Linking.openURL(url).catch((error) => {
          console.warn("Unable to open media:", error);
        });
      }
    };

    return (
      <>
      <View
  {...swipeResponder.panHandlers}
  className={`w-full ${isSelected ? "bg-white/10" : ""}`}
>
            <Animated.View
          pointerEvents="none"
          style={{
            
            position: "absolute",
            left: mine ? undefined : 8,
            right: mine ? 8 : undefined,
            top: 10,
            opacity: swipeX.interpolate({
              inputRange: [0, 20, 50],
              outputRange: [0, 0.5, 1],
              extrapolate: "clamp",
            }),
          }}
        >
          <Ionicons
            name="arrow-undo"
            size={20}
            color="#8bb8ff"
          />
        </Animated.View>
           <Animated.View
            style={{
              width: "100%",
              transform: [
               { translateX: swipeX },
               { translateX: highlightX },
              ],
            }}
            className="self-stretch"
          >
          <Pressable
        onPress={() => {
         if (isSelectionMode) onSelect?.(m);
        }}
        onLongPress={() => onSelect?.(m)}
        delayLongPress={400}
        className={`max-w-[80%] rounded-[18px] overflow-hidden ${
          hasMedia && !m.content
            ? "p-1"
            : "px-3.5 pt-2.5 pb-2"
        } ${
          mine
            ? "self-end bg-[#16355f] border border-[#2a5a9a]/40 rounded-br-md"
            : "self-start bg-[#121b2d] border border-white/6 rounded-bl-md"
        } ${
          m.pending ? "opacity-60" : ""
        }`}
      >
                {replyMessage ? (
          <Pressable
            onPress={() => onJumpToMessage?.(replyMessage)}
            className="mb-2 px-2 py-1.5 rounded-lg bg-black/25 border-l-4 border-[#8bb8ff] active:opacity-70"
          >
            <Text className="text-[#8bb8ff] text-xs font-semibold">
              {replyMessage.sender_id === me?.id ? "You" : "Reply"}
            </Text>
            <Text className="text-white/80 text-xs" numberOfLines={2}>
              {replyMessage.content || "Message"}
            </Text>
          </Pressable>
        ) : null}
  

        {/* IMAGE MESSAGE */}

{m.media_url && m.media_type === "image" ? (
  <>
    <Pressable onPress={() => setImageViewerOpen(true)}>
      <Image
        source={{ uri: url }}
        className="w-[230px] h-[230px] rounded-2xl mb-1"
        resizeMode="cover"
      />
    </Pressable>

    <Modal
      visible={imageViewerOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setImageViewerOpen(false)}
    >
      <Pressable
        onPress={() => setImageViewerOpen(false)}
        style={{
          flex: 1,
          backgroundColor: "#000",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Image
          source={{ uri: url }}
          style={{ width: "100%", height: "85%" }}
          resizeMode="contain"
        />
      </Pressable>
    </Modal>
  </>
) : null}

        {/* VIDEO MESSAGE */}

        {m.media_url && m.media_type === "video" ? (
          <Video
            source={{ uri: url }}
            useNativeControls
            resizeMode={ResizeMode.CONTAIN}
            style={{
              width: 230,
              height: 230,
              borderRadius: 16,
              marginBottom: 4,
              backgroundColor: "#000",
            }}
          />
        ) : null}

        {/* AUDIO / DOCUMENT MESSAGE */}

        

    
         {/* AUDIO MESSAGE */}

{m.media_url && m.media_type === "audio" ? (
  <AudioPlayer uri={url} />
) : null}

{/* DOCUMENT MESSAGE */}

{m.media_url && m.media_type === "document" ? (
  <Pressable
    onPress={openMedia}
    className="flex-row items-center mb-1.5 pr-3 py-2 pl-2 rounded-xl bg-black/20 active:opacity-70"
  >
    <View className="w-9 h-9 rounded-lg bg-white/10 items-center justify-center">
      <Ionicons
        name="document-text"
        size={18}
        color="#bcd4ff"
      />
    </View>

    <Text className="text-[#dbe8ff] text-[13px] font-semibold ml-2.5">
      Open file
    </Text>
  </Pressable>
) : null}

        {m.content ? (
          <Text className="text-[#f4f6fb] text-[15px] leading-[21px]">
            {m.content}
          </Text>
        ) : null}

        {/* MESSAGE TIME + STATUS */}

        <View
          className={`flex-row justify-end items-center mt-0.5 gap-1 ${
            hasMedia && !m.content
              ? "pr-2 pb-1"
              : ""
          }`}
        >

          <Text
            className={`text-[10px] ${
              mine
                ? "text-white/60"
                : "text-[#8493ab]"
            }`}
          >
            {hhmm(m.created_at)}
          </Text>

          {/* PENDING STATUS */}

          {mine && m.pending ? (
            <Ionicons
              name="time-outline"
              size={12}
              color="#ffffff99"
            />
          ) : null}

                    {/* SENT / DELIVERED / READ STATUS */}

          {mine && !m.pending ? (
            <Ionicons
              name={
                m.is_read || m.is_delivered
                  ? "checkmark-done"
                  : "checkmark"
              }
              size={14}
              color={
                m.is_read
                  ? "#7ff0c8"
                  : "#ffffff99"
              }
            />
          ) : null}

        </View>

      </Pressable>
     </Animated.View>
     </View>
     </>
    );
  },

  // ===================================================
  // MEMO COMPARISON
  // ===================================================

  (prev, next) =>
    prev.message === next.message &&
    prev.me?.id === next.me?.id &&
    prev.onDelete === next.onDelete
    && prev.replyMessage === next.replyMessage
    && prev.onReply === next.onReply
    && prev.highlighted === next.highlighted
    && prev.onSelect === next.onSelect
    && prev.isSelected === next.isSelected
    && prev.isSelectionMode === next.isSelectionMode
);

// =====================================================
// ATTACH SUB COMPONENTS
// =====================================================

Message.Header = Header;
Message.DateSeparator = DateSeparator;
Message.TypingIndicator = TypingIndicator;
Message.EmojiPicker = EmojiPicker;

// =====================================================
// EXPORT
// =====================================================

export default Message;
