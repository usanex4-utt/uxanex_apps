
import React, { memo, useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  Linking,
  Modal,
  Alert,
  PanResponder,
  Animated,
  Platform,
  StatusBar,
  TextInput,
  ScrollView,
  Share,
  useWindowDimensions,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { Audio, Video, ResizeMode } from "expo-av";

import { absUrl } from "../../api/client";
import { Avatar } from "../ui";
import { hhmm, EMOJIS } from "./chatUtils";

// =====================================================
// BLACK + GRAY CHAT THEME
// =====================================================

const COLORS = {
  background: "#080c16",
  outgoing: "#1F68D2",
  incoming: "#101B2C",
  incomingBorder: "#263D5C",
  outgoingBorder: "#397FE0",
  white: "#FFFFFF",
  text: "#F2F5FA",
  muted: "#A0AEC0",
  accent: "#60A5FA",
  read: "#53BDEB",
};

// =====================================================
// CHAT HEADER
// =====================================================

const Header = ({ peer, name }) => (
  <View className="items-center pt-20 pb-5">
    <View
      className="p-1 rounded-full"
      style={{
        borderWidth: 1,
        borderColor: "#383838",
        backgroundColor: "#171717",
      }}
    >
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
      <Text className="text-[#999999] text-[12px] mt-0.5">
        @{peer.username}
      </Text>
    ) : null}

    <View
      className="flex-row items-center mt-4 px-3.5 py-1.5 rounded-full"
      style={{
        backgroundColor: "#191919",
        borderWidth: 1,
        borderColor: "#333333",
      }}
    >
      <Ionicons
        name="lock-closed"
        size={11}
        color="#BDBDBD"
      />

      <Text className="text-[#AAAAAA] text-[11px] ml-1.5">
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
    <Text
      className="text-[11px] font-medium px-4 py-1 rounded-full overflow-hidden"
      style={{
        color: "#AAAAAA",
        backgroundColor: "#191919",
        borderWidth: 1,
        borderColor: "#333333",
      }}
    >
      {label}
    </Text>
  </View>
);

// =====================================================
// TYPING INDICATOR
// =====================================================

const TypingIndicator = () => (
  <View className="px-4 pb-1.5">
    <View
      className="self-start flex-row items-center px-3 py-1.5 rounded-full"
      style={{
        backgroundColor: "#191919",
        borderWidth: 1,
        borderColor: "#333333",
      }}
    >
      <View className="flex-row gap-1">
        <View className="w-1.5 h-1.5 rounded-full bg-[#CCCCCC]" />
        <View className="w-1.5 h-1.5 rounded-full bg-[#999999]" />
        <View className="w-1.5 h-1.5 rounded-full bg-[#666666]" />
      </View>

      <Text className="text-[#AAAAAA] text-[11px] ml-2">
        typing
      </Text>
    </View>
  </View>
);

// =====================================================
// EMOJI PICKER
// =====================================================

const EmojiPicker = ({ emojis = [], onPick, onClose, onSwapPosition }) => {
  const [activeTab, setActiveTab] = useState("emoji");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");

  const filteredEmojis = searchText.trim()
    ? emojis.filter((emoji) => String(emoji).includes(searchText.trim()))
    : emojis;

  return (
    <View
      style={{
        backgroundColor: "#101010",
        borderColor: "#292929",
        borderWidth: 1,
        borderRadius: 18,
        marginHorizontal: 8,
        marginVertical: 4,
        overflow: "hidden",
        maxHeight: 214,
      }}
    >
      <View
        style={{
          minHeight: 38,
          paddingHorizontal: 9,
          flexDirection: "row",
          alignItems: "center",
          borderBottomWidth: 1,
          borderBottomColor: "#252525",
          backgroundColor: "#151515",
        }}
      >
        <Pressable
          onPress={() => setSearchOpen((value) => !value)}
          hitSlop={8}
          style={{ width: 30, alignItems: "flex-start", justifyContent: "center" }}
        >
          <Ionicons name="search-outline" size={18} color="#B8B8B8" />
        </Pressable>

        {searchOpen ? (
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search emoji"
            placeholderTextColor="#777777"
            autoFocus
            style={{ flex: 1, color: "#FFFFFF", fontSize: 12, paddingVertical: 5 }}
          />
        ) : (
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 19 }}>
            <Pressable onPress={() => setActiveTab("emoji")} style={{ alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="happy-outline" size={19} color={activeTab === "emoji" ? "#FFFFFF" : "#777777"} />
              {activeTab === "emoji" ? <View style={{ height: 2, width: 17, borderRadius: 2, backgroundColor: "#D0D0D0", marginTop: 2 }} /> : null}
            </Pressable>
            <Pressable onPress={() => setActiveTab("gif")} style={{ alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: activeTab === "gif" ? "#FFFFFF" : "#777777", fontSize: 12, fontWeight: "700" }}>GIF</Text>
              {activeTab === "gif" ? <View style={{ height: 2, width: 17, borderRadius: 2, backgroundColor: "#D0D0D0", marginTop: 2 }} /> : null}
            </Pressable>
            <Pressable onPress={() => setActiveTab("sticker")} style={{ alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="sticker-outline" size={18} color={activeTab === "sticker" ? "#FFFFFF" : "#777777"} />
              {activeTab === "sticker" ? <View style={{ height: 2, width: 17, borderRadius: 2, backgroundColor: "#D0D0D0", marginTop: 2 }} /> : null}
            </Pressable>
          </View>
        )}

        <Pressable
          onPress={onSwapPosition}
          hitSlop={8}
          style={{ width: 29, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="swap-vertical-outline" size={19} color="#B8B8B8" />
        </Pressable>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          style={{ width: 25, alignItems: "flex-end", justifyContent: "center" }}
        >
          <Ionicons name="close" size={20} color="#B8B8B8" />
        </Pressable>
      </View>

      {activeTab === "emoji" ? (
        <ScrollView
          style={{ maxHeight: 166 }}
          contentContainerStyle={{ paddingHorizontal: 7, paddingVertical: 5, flexDirection: "row", flexWrap: "wrap" }}
          showsVerticalScrollIndicator={true}
          nestedScrollEnabled
          keyboardShouldPersistTaps="always"
        >
          {filteredEmojis.map((emoji, index) => (
            <Pressable
              key={`${emoji}-${index}`}
              onPress={() => onPick?.(emoji)}
              style={{ width: "12.5%", alignItems: "center", paddingVertical: 5 }}
            >
              <Text style={{ fontSize: 32 }}>{emoji}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={{ height: 112, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#888888", fontSize: 12 }}>
            {activeTab === "gif" ? "GIFs" : "Stickers"}
          </Text>
        </View>
      )}
    </View>
  );
};

// =====================================================
// AUDIO PLAYER
// =====================================================

const AudioPlayer = ({ uri, isMine }) => {
  const soundRef = useRef(null);
  const mountedRef = useRef(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      const sound = soundRef.current;
      soundRef.current = null;

      if (sound) {
        sound.unloadAsync().catch(() => { });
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
            if (status.isLoaded && mountedRef.current) {
              setIsPlaying(status.isPlaying);
            }
          }
        );

        if (!mountedRef.current) {
          await sound.unloadAsync().catch(() => { });
          return;
        }

        soundRef.current = sound;
      } else {
        const status = await soundRef.current.getStatusAsync();

        if (!status.isLoaded) return;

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
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  };

  return (
    <Pressable
      onPress={togglePlayback}
      className="flex-row items-center mb-1.5 pr-4 py-3 pl-3 rounded-xl active:opacity-70"
      style={{
        backgroundColor: isMine ? "#424242" : "#292929",
      }}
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
        color="#FFFFFF"
      />

      <Text className="text-white text-[13px] font-semibold ml-2">
        {isLoading
          ? "Loading..."
          : isPlaying
            ? "Pause audio"
            : "Play audio"}
      </Text>
    </Pressable>
  );
};



const getCallEvent = (content) => {
  if (typeof content !== "string") return null;

  const value = content.trim();

  if (!value.startsWith('{"type":"call_event"')) return null;

  try {
    const parsed = JSON.parse(value);

    return parsed?.type === "call_event" ? parsed : null;
  } catch {
    return null;
  }
};
// =====================================================
// MESSAGE COMPONENT
// =====================================================

const Message = memo(
  function Message({
    message: m,
    replyMessage,
    me,
    isMine,
    onDelete,
    onPin,
    onEdit,
    onReply,
    onJumpToMessage,
    highlighted,
    onSelect,
    isSelected,
    isSelectionMode,
    peerName,
    onReact,
    onReactionPress,
    onReactionPickerOpen,
    onReactionPickerClose,
    reactionPickerDismissSignal = 0,
  }) {
    const swipeX = useRef(new Animated.Value(0)).current;
    const highlightX = useRef(new Animated.Value(0)).current;
    const highlightOpacity = useRef(
      new Animated.Value(0)
    ).current;

    const [imageViewerOpen, setImageViewerOpen] = useState(false);
    const [imageViewerHeaderVisible, setImageViewerHeaderVisible] = useState(true);
    const [reactionPopupOpen, setReactionPopupOpen] = useState(false);
    const [fullEmojiPickerOpen, setFullEmojiPickerOpen] = useState(false);
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const messageRowRef = useRef(null);
    const messageBubbleRef = useRef(null);
    const [reactionPopupPosition, setReactionPopupPosition] = useState({ left: 10, top: 100, width: 320 });

    const measureReactionPopup = () => {
      requestAnimationFrame(() => {
        messageBubbleRef.current?.measureInWindow((bubbleX, bubbleY, bubbleWidth, bubbleHeight) => {
          const popupWidth = Math.max(200, Math.min(340, windowWidth - 20));
          const popupHeight = 62 + 7 + 6 * 55 + 42;
          const left = Math.max(10, (windowWidth - popupWidth) / 2);
          const top = Math.max(12, (windowHeight - popupHeight) / 2);
          setReactionPopupPosition({ left, top, width: popupWidth });
        });
      });
    };

    useEffect(() => {
      if (reactionPickerDismissSignal) {
        setReactionPopupOpen(false);
        setFullEmojiPickerOpen(false);
      }
    }, [reactionPickerDismissSignal]);

    // -------------------------------------------------
    // HIGHLIGHT ANIMATION
    // -------------------------------------------------

    useEffect(() => {
      if (!highlighted) {
        highlightOpacity.setValue(0);
        return;
      }

      highlightX.setValue(0);

      const animation = Animated.parallel([
        Animated.sequence([
          Animated.timing(highlightX, {
            toValue: 5,
            duration: 100,
            useNativeDriver: Platform.OS !== "web",
          }),
          Animated.timing(highlightX, {
            toValue: -5,
            duration: 100,
            useNativeDriver: Platform.OS !== "web",
          }),
          Animated.timing(highlightX, {
            toValue: 0,
            duration: 100,
            useNativeDriver: Platform.OS !== "web",
          }),
        ]),
        Animated.sequence([
          Animated.timing(highlightOpacity, {
            toValue: 1,
            duration: 150,
            useNativeDriver: false,
          }),
          Animated.timing(highlightOpacity, {
            toValue: 0,
            duration: 1200,
            useNativeDriver: false,
          }),
        ]),
      ]);

      animation.start();

      return () => animation.stop();
    }, [highlighted, highlightX, highlightOpacity]);

    // -------------------------------------------------
    // RESET SWIPE
    // -------------------------------------------------

    const resetSwipe = () => {
      Animated.spring(swipeX, {
        toValue: 0,
        useNativeDriver: Platform.OS !== "web",
        speed: 20,
        bounciness: 6,
      }).start();
    };

    // -------------------------------------------------
    // SWIPE TO REPLY
    // -------------------------------------------------


    // -------------------------------------------------
    // SWIPE TO REPLY + EDIT
    // -------------------------------------------------

    const swipeResponder = React.useMemo(
      () =>
        PanResponder.create({
          onMoveShouldSetPanResponderCapture: (_, gesture) => {
            const horizontal =
              Math.abs(gesture.dx) >
              Math.abs(gesture.dy) * 1.15;

            const replySwipe = gesture.dx > 8;
            const editSwipe =
              gesture.dx < -8 &&
              isMine &&
              !!m?.content &&
              !m?.media_url &&
              !m?.media_type;

            return horizontal && (replySwipe || editSwipe);
          },

          onMoveShouldSetPanResponder: (_, gesture) => {
            const horizontal =
              Math.abs(gesture.dx) >
              Math.abs(gesture.dy) * 1.15;

            const replySwipe = gesture.dx > 8;
            const editSwipe =
              gesture.dx < -8 &&
              isMine &&
              !!m?.content &&
              !m?.media_url &&
              !m?.media_type;

            return horizontal && (replySwipe || editSwipe);
          },

          onPanResponderTerminationRequest: () => false,

          onPanResponderMove: (_, gesture) => {
            const canEdit =
              isMine &&
              !!m?.content &&
              !m?.media_url &&
              !m?.media_type;

            const minX = canEdit ? -80 : 0;

            swipeX.setValue(
              Math.max(minX, Math.min(gesture.dx, 80))
            );
          },

          onPanResponderRelease: (_, gesture) => {
            const horizontal =
              Math.abs(gesture.dx) >
              Math.abs(gesture.dy) * 1.15;

            if (horizontal && gesture.dx >= 45) {
              onReply?.(m);
            } else if (
              horizontal &&
              gesture.dx <= -45 &&
              isMine &&
              !!m?.content &&
              !m?.media_url &&
              !m?.media_type
            ) {
              onEdit?.(m);
            }

            resetSwipe();
          },

          onPanResponderTerminate: resetSwipe,
        }),
      [m, isMine, onReply, onEdit, swipeX]
    );

    const callEvent = getCallEvent(m?.content);
    const isCallEvent = !!callEvent;
    // -------------------------------------------------
    // MEDIA URL
    // -------------------------------------------------

    const url = m.media_url
      ? absUrl(m.media_url)
      : null;

    const hasMedia =
      !!m.media_url &&
      ["image", "video"].includes(m.media_type);

    const openMedia = () => {
      if (!url) return;

      Linking.openURL(url).catch((error) => {
        console.warn("Unable to open media:", error);
      });
    };

    // -------------------------------------------------
    // BUBBLE STYLE
    // -------------------------------------------------

    const bubbleStyle = {
      backgroundColor: isMine
        ? COLORS.outgoing
        : COLORS.incoming,

      borderWidth: 1,

      borderColor: isMine
        ? COLORS.outgoingBorder
        : COLORS.incomingBorder,

      alignSelf: isMine
        ? "flex-end"
        : "flex-start",

      maxWidth: "80%",
      ...(isMine ? {
        shadowColor: "#4C9AFF",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.22,
        shadowRadius: 6,
        elevation: 3,
      } : {}),
    };

    return (
      <View
        ref={messageRowRef}
        {...swipeResponder.panHandlers}
        className="w-full"
        style={{
          backgroundColor: isSelected
            ? "#FFFFFF0D"
            : "transparent",
          borderRadius: 12,
          paddingVertical: 4,
          overflow: "visible",
          zIndex: (reactionPopupOpen || fullEmojiPickerOpen) ? 1000 : 0,
          elevation: (reactionPopupOpen || fullEmojiPickerOpen) ? 20 : 0,
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: "#252A32",
            opacity: highlightOpacity,
            borderRadius: 12,
          }}
        />
        {/* REPLY SWIPE ICON */}

        <Animated.View
          style={{
            position: "absolute",
            left: isMine ? undefined : 8,
            right: isMine ? 8 : undefined,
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
            color="#CCCCCC"
          />
        </Animated.View>
        {/* EDIT SWIPE ICON */}

        {isMine && m.content && !m.media_url && !m.media_type ? (
          <Animated.View
            style={{
              position: "absolute",
              left: 8,
              top: 10,
              opacity: swipeX.interpolate({
                inputRange: [-50, -20, 0],
                outputRange: [1, 0.5, 0],
                extrapolate: "clamp",
              }),
            }}
          >
            <Ionicons
              name="create-outline"
              size={20}
              color="#60A5FA"
            />
          </Animated.View>
        ) : null}

        {/* MESSAGE BUBBLE */}

        <Animated.View
          style={{
            width: "100%",
            transform: [
              { translateX: swipeX },
              { translateX: highlightX },
            ],
          }}
        >
          <Pressable
            ref={messageBubbleRef}
            onPress={() => {
              if (isSelectionMode) {
                onSelect?.(m);
              } else if (reactionPopupOpen) {
                setReactionPopupOpen(false);
                onReactionPickerClose?.();
              }
            }}
            onLongPress={() => {
              if (isSelectionMode) {
                onSelect?.(m);
              } else {
                measureReactionPopup();
                setReactionPopupOpen(true);
                setFullEmojiPickerOpen(false);
                onReactionPickerOpen?.(m);
              }
            }}
            delayLongPress={350}
            style={[
              bubbleStyle,
              {
                borderRadius: 22,
                borderBottomRightRadius: isMine ? 6 : 22,
                borderBottomLeftRadius: isMine ? 22 : 6,
                opacity: m.pending ? 0.65 : 1,
                overflow: "hidden",
              },
              hasMedia && !m.content
                ? { padding: 4 }
                : isMine
                  ? {
                    paddingHorizontal: 11,
                    paddingTop: 7,
                    paddingBottom: 5,
                  }
                  : {
                    paddingHorizontal: 14,
                    paddingTop: 10,
                    paddingBottom: 8,
                  },
            ]}
          >
            {/* REPLY MESSAGE */}

            {replyMessage ? (
              <Pressable
                onPress={() =>
                  onJumpToMessage?.(replyMessage)
                }
                className="mb-2 px-2 py-1.5 rounded-lg"
                style={{
                  backgroundColor: "#00000055",
                  borderLeftWidth: 3,
                  borderLeftColor: "#BBBBBB",
                }}
              >
                <Text className="text-[#E0E0E0] text-xs font-semibold">
                  {String(replyMessage.sender_id) ===
                    String(me?.id)
                    ? "You"
                    : "Reply"}
                </Text>

                <Text
                  className="text-[#BBBBBB] text-xs"
                  numberOfLines={2}
                >
                  {replyMessage.content || "Message"}
                </Text>
              </Pressable>
            ) : null}

            {/* IMAGE MESSAGE */}

            {m.media_url &&
              m.media_type === "image" ? (
              <>
                <Pressable
                  onPress={() => {
                    setImageViewerHeaderVisible(true);
                    setImageViewerOpen(true);
                  }}
                >
                  <Image
                    source={{ uri: url }}
                    className="w-[230px] h-[230px] rounded-xl mb-1"
                    resizeMode="cover"
                  />
                </Pressable>

                <Modal
                  visible={imageViewerOpen}
                  transparent
                  animationType="fade"
                  statusBarTranslucent
                  onRequestClose={() => setImageViewerOpen(false)}
                >
                  <View style={{ flex: 1, backgroundColor: "#000000" }}>
                    {imageViewerHeaderVisible ? (
                      <View
                        style={{
                          minHeight: 76 + (Platform.OS === "android" ? (StatusBar.currentHeight || 24) : 0),
                          paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 24) : 8,
                          paddingHorizontal: 12,
                          paddingBottom: 10,
                          backgroundColor: "#080c16",
                          flexDirection: "row",
                          alignItems: "center",
                        }}
                      >
                        <Pressable
                          onPress={() => setImageViewerOpen(false)}
                          hitSlop={10}
                          style={{ width: 38, alignItems: "flex-start", justifyContent: "center" }}
                        >
                          <Ionicons name="arrow-back" size={25} color="#FFFFFF" />
                        </Pressable>
                        <View style={{ flex: 1, marginLeft: 4 }}>
                          <Text numberOfLines={1} style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>
                            {isMine ? "You" : (peerName || "Chat")}
                          </Text>
                          <Text style={{ color: "#A0AEC0", fontSize: 12, marginTop: 2 }}>
                            {m.created_at
                              ? new Date(m.created_at).toLocaleString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              })
                              : ""}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => { setImageViewerOpen(false); onReply?.(m); }}
                          hitSlop={8}
                          style={{ paddingHorizontal: 8, paddingVertical: 8 }}
                        >
                          <Ionicons name="arrow-undo-outline" size={22} color="#FFFFFF" />
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            Alert.alert("Photo", "Choose an action", [
                              { text: "Reply", onPress: () => { setImageViewerOpen(false); onReply?.(m); } },
                              { text: "Cancel", style: "cancel" },
                            ])
                          }
                          hitSlop={8}
                          style={{ paddingLeft: 8, paddingVertical: 8 }}
                        >
                          <Ionicons name="ellipsis-vertical" size={22} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    ) : null}
                    <Pressable
                      onPress={() => setImageViewerHeaderVisible((visible) => !visible)}
                      style={{ flex: 1, width: "100%", justifyContent: "center", alignItems: "center" }}
                    >
                      <Image
                        source={{ uri: url }}
                        style={{ width: "100%", height: "100%" }}
                        resizeMode="cover"
                      />
                    </Pressable>
                  </View>
                </Modal>
              </>
            ) : null}

            {/* VIDEO MESSAGE */}

            {m.media_url &&
              m.media_type === "video" ? (
              <Video
                source={{ uri: url }}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                style={{
                  width: 230,
                  height: 230,
                  borderRadius: 12,
                  marginBottom: 4,
                  backgroundColor: "#000",
                }}
              />
            ) : null}

            {/* AUDIO MESSAGE */}

            {m.media_url &&
              m.media_type === "audio" ? (
              <AudioPlayer
                uri={url}
                isMine={isMine}
              />
            ) : null}

            {/* DOCUMENT MESSAGE */}

            {m.media_url &&
              m.media_type === "document" ? (
              <Pressable
                onPress={openMedia}
                className="flex-row items-center mb-1.5 pr-3 py-2 pl-2 rounded-xl active:opacity-70"
                style={{
                  backgroundColor: isMine
                    ? "#454545"
                    : "#292929",
                }}
              >
                <View
                  className="w-9 h-9 rounded-lg items-center justify-center"
                  style={{
                    backgroundColor: "#555555",
                  }}
                >
                  <Ionicons
                    name="document-text"
                    size={18}
                    color="#FFFFFF"
                  />
                </View>

                <Text className="text-white text-[13px] font-semibold ml-2.5">
                  Open file
                </Text>
              </Pressable>
            ) : null}

            {/* TEXT MESSAGE */}

            {/* CALL EVENT MESSAGE */}

            {isCallEvent ? (() => {
              const status = String(callEvent.status || "").toLowerCase();
              const callType = callEvent.call_type === "video" ? "video" : "audio";

              const missed = [
                "missed",
                "no_answer",
                "timeout",
                "rejected",
              ].includes(status);

              const completed = status === "completed";

              const iconName = missed
                ? "phone-missed"
                : callType === "video"
                  ? "videocam-outline"
                  : "call-outline";

              const iconColor = missed
                ? "#FF6B6B"
                : isMine
                  ? "#8BC5FF"
                  : "#43D9A3";

              let title = "Call";

              if (missed) {
                title = isMine ? "Call not answered" : "Missed call";
              } else if (status === "rejected") {
                title = isMine ? "Call declined" : "Declined call";
              } else if (status === "cancelled") {
                title = isMine ? "Outgoing call" : "Incoming call";
              } else if (completed) {
                title = isMine ? "Outgoing call" : "Incoming call";
              } else if (status === "failed") {
                title = "Call failed";
              }

              const duration = Math.max(
                0,
                Number(callEvent.duration) || 0
              );

              const durationText = completed
                ? `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`
                : missed
                  ? "Tap to call back"
                  : status === "cancelled"
                    ? "Cancelled"
                    : status === "rejected"
                      ? "Declined"
                      : "Call";

              return (
                <View
                  className="flex-row items-center"
                  style={{
                    minWidth: 205,
                    paddingVertical: 5,
                    paddingHorizontal: 2,
                  }}
                >
                  <View
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 21,
                      backgroundColor: `${iconColor}20`,
                      alignItems: "center",
                      justifyContent: "center",
                      marginRight: 11,
                    }}
                  >
                    <Ionicons
                      name={iconName}
                      size={22}
                      color={iconColor}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: COLORS.white,
                        fontSize: 14,
                        fontWeight: "700",
                      }}
                    >
                      {title}
                    </Text>

                    <Text
                      style={{
                        color: "#C0CAD8",
                        fontSize: 11,
                        marginTop: 3,
                      }}
                    >
                      {callType === "video" ? "Video call" : "Voice call"}
                      {" · "}
                      {durationText}
                    </Text>
                  </View>
                </View>
              );
            })() : null}

            {/* NORMAL TEXT MESSAGE */}

            {m.content && !isCallEvent ? (
              <Text
                style={{
                  color: COLORS.text,
                  fontSize: isMine ? 14 : 15,
                  lineHeight: isMine ? 19 : 21,
                }}
              >
                {m.content}
              </Text>
            ) : null}
            {/* MESSAGE TIME + STATUS */}

            <View
              className={`flex-row justify-end items-center mt-0.5 gap-1 ${hasMedia && !m.content
                ? "pr-2 pb-1"
                : ""
                }`}
            >

              {m.is_edited ? (
                <Text
                  style={{
                    color: COLORS.muted,
                    fontSize: 10,
                    marginRight: 3,
                  }}
                >
                  Edited
                </Text>
              ) : null}
              <Text
                style={{
                  color: COLORS.muted,
                  fontSize: 10,
                }}
              >
                {hhmm(m.created_at)}
              </Text>

              {isMine && m.pending ? (
                <Ionicons
                  name="time-outline"
                  size={12}
                  color="#BBBBBB"
                />
              ) : null}

              {isMine && !m.pending ? (
                <Ionicons
                  name={
                    m.is_read || m.is_delivered
                      ? "checkmark-done"
                      : "checkmark"
                  }
                  size={19}
                  color={
                    m.is_read
                      ? "#8FE1FF"
                      : "#FFFFFF"
                  }
                  style={{
                    marginLeft: 1,
                    textShadowColor: m.is_read ? "#53BDEB" : "#FFFFFF",
                    textShadowOffset: { width: 0, height: 0 },
                    textShadowRadius: 2,
                  }}
                />
              ) : null}
            </View>
          </Pressable>
        </Animated.View>

        {Array.isArray(m.reactions) && m.reactions.length > 0 ? (
          <View
            style={{
              alignSelf: isMine ? "flex-end" : "flex-start",
              flexDirection: "row",
              flexWrap: "wrap",
              marginTop: -2,
              marginHorizontal: 8,
              paddingHorizontal: 7,
              paddingVertical: 2,
              borderRadius: 12,
              backgroundColor: "rgba(26,26,26,0.88)",
            }}
          >
            {m.reactions.map((reaction) => (
              <Pressable
                key={String(reaction.id || reaction.actor_id)}
                onPress={() => onReactionPress?.(m, reaction)}
                hitSlop={6}
              >
                <Text style={{ fontSize: 16, marginRight: 3 }}>
                  {reaction.emoji}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Modal
          visible={reactionPopupOpen || fullEmojiPickerOpen}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => {
            setReactionPopupOpen(false);
            setFullEmojiPickerOpen(false);
            onReactionPickerClose?.();
          }}
        >
          <View style={{ flex: 1 }} pointerEvents="box-none">
            <Pressable
              onPress={() => {
                setReactionPopupOpen(false);
                setFullEmojiPickerOpen(false);
                onReactionPickerClose?.();
              }}
              style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.10)", zIndex: 0, elevation: 0 }}
            />
            <View pointerEvents="box-none" style={{ position: "absolute", top: reactionPopupPosition.top, left: reactionPopupPosition.left, width: reactionPopupPosition.width, zIndex: 1000, elevation: 1000 }}>
              {fullEmojiPickerOpen ? (
                <EmojiPicker
                  emojis={EMOJIS}
                  onPick={(emoji) => {
                    onReact?.(m, emoji);
                    setFullEmojiPickerOpen(false);
                    setReactionPopupOpen(false);
                    onReactionPickerClose?.();
                  }}
                  onClose={() => setFullEmojiPickerOpen(false)}
                  onSwapPosition={() => { }}
                />
              ) : (
                <>
                  <View style={{ width: "100%", minHeight: 62, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 30, backgroundColor: "rgba(26,26,26,0.97)", flexDirection: "row", flexWrap: "nowrap", alignItems: "center", justifyContent: "space-between", marginBottom: 7 }}>
                    {["❤️", "😂", "😍", "😮", "😢", "👍"].map((emoji) => (
                      <Pressable key={emoji} onPress={() => {
                        onReact?.(m, emoji);
                        setReactionPopupOpen(false);
                        onReactionPickerClose?.();
                      }} hitSlop={6} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 28 }}>{emoji}</Text>
                      </Pressable>
                    ))}
                    <Pressable onPress={() => setFullEmojiPickerOpen(true)} hitSlop={7} style={{ width: 30, alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="add-outline" size={27} color="#FFFFFF" />
                    </Pressable>
                  </View>
                  <View style={{ width: Math.min(220, windowWidth - 20), backgroundColor: "rgba(26,26,26,0.97)", borderRadius: 17, paddingHorizontal: 5, paddingVertical: 4 }}>
                    <View style={{ minHeight: 38, paddingHorizontal: 9, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                      <Text numberOfLines={1} style={{ color: "#BDBDBD", fontSize: 11, fontWeight: "500", flex: 1 }}>
                        {isMine ? "Sent" : "Received"} · {m.created_at && !Number.isNaN(new Date(m.created_at).getTime()) ? new Date(m.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }) : "Time unavailable"}
                      </Text>
                      <Pressable onPress={() => {
                        setReactionPopupOpen(false);
                        setFullEmojiPickerOpen(false);
                        onReactionPickerClose?.();
                      }} hitSlop={8} style={{ width: 28, height: 30, alignItems: "center", justifyContent: "center" }}>
                        <Ionicons name="close" size={20} color="#FFFFFF" />
                      </Pressable>
                    </View>
                    {[
                      { label: "Reply", icon: "arrow-undo-outline", action: () => onReply?.(m) },
                      { label: "Forward", icon: "arrow-redo-outline", action: () => Share.share({ message: String(m.content || m.media_url || "Message") }) },
                      {
                        label: "Copy", icon: "copy-outline", action: async () => {
                          if (m.content) await Clipboard.setStringAsync(String(m.content));
                          else if (m.media_url) await Clipboard.setStringAsync(String(absUrl(m.media_url)));
                        }
                      },
                      { label: m.is_pinned ? "Unpin" : "Pin", icon: m.is_pinned ? "pin" : "pin-outline", action: () => onPin?.(m) },
                      { label: "Delete", icon: "trash-outline", danger: true, action: () => onDelete?.(m) },
                    ].map((item) => (
                      <Pressable key={item.label} onPress={async () => {
                        setReactionPopupOpen(false);
                        setFullEmojiPickerOpen(false);
                        onReactionPickerClose?.();
                        try { await item.action(); } catch (error) { console.warn("Message action failed:", error); }
                      }} android_ripple={{ color: "rgba(255,255,255,0.12)" }} style={{ height: 55, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", zIndex: 1001, elevation: 2 }}>
                        <Ionicons name={item.icon} size={23} color={item.danger ? "#E58A8A" : "#E5E5E5"} style={{ width: 34 }} />
                        <Text style={{ color: item.danger ? "#E58A8A" : "#F2F2F2", fontSize: 17, fontWeight: "500" }}>{item.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
            </View>
          </View>
        </Modal>
      </View>
    );
  },

  // ===================================================
  // MEMO COMPARISON
  // ===================================================

  (prev, next) =>
    prev.message === next.message &&
    prev.isMine === next.isMine &&
    prev.me?.id === next.me?.id &&
    prev.peerName === next.peerName &&
    prev.onDelete === next.onDelete &&
    prev.onPin === next.onPin &&
    prev.replyMessage === next.replyMessage &&
    prev.onReply === next.onReply &&
    prev.onEdit === next.onEdit &&
    prev.onReact === next.onReact &&
    prev.onReactionPress === next.onReactionPress &&
    prev.onReactionPickerOpen === next.onReactionPickerOpen &&
    prev.onReactionPickerClose === next.onReactionPickerClose &&
    prev.reactionPickerDismissSignal === next.reactionPickerDismissSignal &&
    prev.highlighted === next.highlighted &&
    prev.onSelect === next.onSelect &&
    prev.isSelected === next.isSelected &&
    prev.isSelectionMode === next.isSelectionMode
);

// =====================================================
// ATTACHED COMPONENTS
// =====================================================

Message.Header = Header;
Message.DateSeparator = DateSeparator;
Message.TypingIndicator = TypingIndicator;
Message.EmojiPicker = EmojiPicker;

export default Message;
