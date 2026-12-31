import {
  View,
  Text,
  Pressable,
  Image,
  Modal,
  Alert,
  Animated,
  Platform,
  StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Video, ResizeMode } from "expo-av";
import { hhmm } from "../chatUtils";
import { COLORS } from "./helpers";
import { AudioPlayer } from "./AudioPlayer";
import { renderCallEventMessage } from "./renderCallEventMessage";
import { textShadow } from "../../../theme/textShadow";

export function renderMessageBubble({
  swipeX,
  highlightX,
  messageBubbleRef,
  isSelectionMode,
  onSelect,
  m,
  reactionPopupOpen,
  setReactionPopupOpen,
  onReactionPickerClose,
  measureReactionPopup,
  setFullEmojiPickerOpen,
  onReactionPickerOpen,
  bubbleStyle,
  isMine,
  hasMedia,
  replyMessage,
  onJumpToMessage,
  me,
  setImageViewerHeaderVisible,
  setImageViewerOpen,
  url,
  imageViewerOpen,
  imageViewerHeaderVisible,
  peerName,
  onReply,
  openMedia,
  isCallEvent,
  callEvent,
  onRetryUpload,
}) {
  const mediaType = String(m.media_type || "").toLowerCase();
  const mediaUrlPath = String(m.media_url || "").split("?")[0].split("#")[0];
  const videoFileHint = /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(String(m.content || "")) || /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(mediaUrlPath);
  const imageFileHint = /\.(jpe?g|png|webp|gif)$/i.test(String(m.content || "")) || /\.(jpe?g|png|webp|gif)$/i.test(mediaUrlPath);
  const photoMessage = !!m.media_url && (mediaType === "image" || mediaType.startsWith("image/") || imageFileHint);
  const videoMessage = !!m.media_url && (mediaType === "video" || mediaType.startsWith("video/") || videoFileHint);
  const mediaOnlyMessage = !!m.media_url && !m.content;
  const isImageFilename = photoMessage && typeof m.content === "string" && /^\S+\.(jpe?g|png|webp|gif)$/i.test(m.content.trim());
  const isVideoFilename = videoMessage && typeof m.content === "string" && /^\S+\.(mp4|mov|webm|m4v)$/i.test(m.content.trim());
  const displayContent = isImageFilename || isVideoFilename ? "" : m.content;

  return (
    <Animated.View
      style={{
        width: "100%",
        transform: [{ translateX: swipeX }, { translateX: highlightX }],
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
            borderRadius: photoMessage ? 14 : 22,
            borderBottomRightRadius: isMine ? (photoMessage ? 14 : 6) : 22,
            borderBottomLeftRadius: isMine ? 22 : (photoMessage ? 14 : 6),
            opacity: m.pending ? 0.65 : 1,
            overflow: "hidden",
            ...(mediaOnlyMessage ? { padding: 0, shadowOpacity: 0, shadowRadius: 0, elevation: 0 } : {}),
          },
          hasMedia && !m.content
            ? { padding: 0 }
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
        {replyMessage ? (
          <Pressable
            onPress={() => onJumpToMessage?.(replyMessage)}
            className="mb-2 px-2 py-1.5 rounded-lg"
            style={{
              backgroundColor: "#00000055",
              borderLeftWidth: 3,
              borderLeftColor: "#BBBBBB",
            }}
          >
            <Text className="text-[#E0E0E0] text-xs font-semibold">
              {String(replyMessage.sender_id) === String(me?.id) ? "You" : "Reply"}
            </Text>
            <Text className="text-[#BBBBBB] text-xs" numberOfLines={2}>
              {replyMessage.content || "Message"}
            </Text>
          </Pressable>
        ) : null}

        {photoMessage ? (
          <>
            <View style={{ position: "relative" }}>
              <Pressable
                onPress={() => {
                  setImageViewerHeaderVisible(true);
                  setImageViewerOpen(true);
                }}
              >
                <Image
                  source={{ uri: url }}
                  style={{
                    width: 230,
                    height: 230,
                    borderRadius: photoMessage ? 14 : 12,
                  }}
                  resizeMode="cover"
                />
              </Pressable>
              {photoMessage ? (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    right: 9,
                    bottom: 8,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    paddingHorizontal: 7,
                    paddingVertical: 3,
                    borderRadius: 12,
                    backgroundColor: "rgba(0,0,0,0.48)",
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontSize: 11 }}>
                    {hhmm(m.created_at)}
                  </Text>
                  {isMine ? (
                    <Ionicons
                      name={m.pending ? "time-outline" : m.is_read || m.is_delivered ? "checkmark-done" : "checkmark"}
                      size={17}
                      color={m.is_read ? "#8FE1FF" : "#FFFFFF"}
                      style={m.pending ? undefined : textShadow(m.is_read ? "#53BDEB" : "#FFFFFF", 2)}
                    />
                  ) : null}
                </View>
              ) : null}
            </View>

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
                      minHeight:
                        76 + (Platform.OS === "android" ? StatusBar.currentHeight || 24 : 0),
                      paddingTop: Platform.OS === "android" ? StatusBar.currentHeight || 24 : 8,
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
                      <Text
                        numberOfLines={1}
                        style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}
                      >
                        {isMine ? "You" : peerName || "Chat"}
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
                      onPress={() => {
                        setImageViewerOpen(false);
                        onReply?.(m);
                      }}
                      hitSlop={8}
                      style={{ paddingHorizontal: 8, paddingVertical: 8 }}
                    >
                      <Ionicons name="arrow-undo-outline" size={22} color="#FFFFFF" />
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        Alert.alert("Photo", "Choose an action", [
                          {
                            text: "Reply",
                            onPress: () => {
                              setImageViewerOpen(false);
                              onReply?.(m);
                            },
                          },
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
                  style={{
                    flex: 1,
                    width: "100%",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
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

        {videoMessage ? (
          <View style={{ position: "relative", width: 230, height: 230, backgroundColor: "#000", borderRadius: 14, overflow: "hidden" }}>
            <Video
              source={{ uri: url }}
              useNativeControls
              resizeMode={ResizeMode.CONTAIN}
              style={{ width: "100%", height: "100%", backgroundColor: "#000" }}
            />
            {m.status === "uploading" || m.status === "failed" ? (
              <View
                pointerEvents="box-none"
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 0,
                  bottom: 0,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "rgba(0,0,0,0.42)",
                }}
              >
                {m.status === "failed" ? (
                  <Pressable onPress={() => onRetryUpload?.(m)} style={{ alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: "rgba(20,20,20,0.92)" }}>
                    <Ionicons name="refresh-circle-outline" size={27} color="#FFFFFF" />
                    <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700", marginTop: 4 }}>Tap to retry</Text>
                  </Pressable>
                ) : <Ionicons name="cloud-upload-outline" size={27} color="#FFFFFF" />}
                <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700", marginTop: 5 }}>
                  {m.status === "failed" ? "Upload failed" : `${Math.round(m.uploadProgress || 0)}%`}
                </Text>
                {m.status === "uploading" ? (
                  <View style={{ width: 145, height: 4, borderRadius: 4, backgroundColor: "#777777", marginTop: 8, overflow: "hidden" }}>
                    <View style={{ width: `${Math.max(0, Math.min(100, Number(m.uploadProgress) || 0))}%`, height: 4, backgroundColor: "#FFFFFF" }} />
                  </View>
                ) : null}
              </View>
            ) : null}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                right: 9,
                bottom: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 7,
                paddingVertical: 3,
                borderRadius: 12,
                backgroundColor: "rgba(0,0,0,0.58)",
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 11 }}>{hhmm(m.created_at)}</Text>
              {isMine ? (
                <Ionicons
                  name={m.pending ? "time-outline" : m.is_read || m.is_delivered ? "checkmark-done" : "checkmark"}
                  size={17}
                  color={m.is_read ? "#8FE1FF" : "#FFFFFF"}
                />
              ) : null}
            </View>
          </View>
        ) : null}

        {m.media_url && (mediaType === "audio" || mediaType.startsWith("audio/")) ? <AudioPlayer uri={url} isMine={isMine} /> : null}

        {m.media_url && !photoMessage && !videoMessage && mediaType === "document" ? (
          <Pressable
            onPress={openMedia}
            className="flex-row items-center mb-1.5 pr-3 py-2 pl-2 rounded-xl active:opacity-70"
            style={{
              backgroundColor: isMine ? "#454545" : "#292929",
            }}
          >
            <View
              className="w-9 h-9 rounded-lg items-center justify-center"
              style={{ backgroundColor: "#555555" }}
            >
              <Ionicons name="document-text" size={18} color="#FFFFFF" />
            </View>
            <Text className="text-white text-[13px] font-semibold ml-2.5">Open file</Text>
          </Pressable>
        ) : null}

        {renderCallEventMessage({ isCallEvent, callEvent, isMine })}

        {displayContent && !isCallEvent ? (
          <Text
            style={{
              color: COLORS.text,
              fontSize: isMine ? 14 : 15,
              lineHeight: isMine ? 19 : 21,
            }}
          >
            {displayContent}
          </Text>
        ) : null}

        {!photoMessage && !videoMessage ? (
          <View
            className={`flex-row justify-end items-center mt-0.5 gap-1 ${
              hasMedia && !m.content ? "pr-2 pb-1" : ""
            }`}
          >
            {m.is_edited ? (
              <Text style={{ color: COLORS.muted, fontSize: 10, marginRight: 3 }}>Edited</Text>
            ) : null}
            <Text style={{ color: COLORS.muted, fontSize: 10 }}>
              {hhmm(m.created_at)}
            </Text>
            {isMine && m.pending ? (
              <Ionicons name="time-outline" size={12} color="#BBBBBB" />
            ) : null}
            {isMine && !m.pending ? (
              <Ionicons
                name={m.is_read || m.is_delivered ? "checkmark-done" : "checkmark"}
                size={19}
                color={m.is_read ? "#8FE1FF" : "#FFFFFF"}
                style={{ marginLeft: 1, ...textShadow(m.is_read ? "#53BDEB" : "#FFFFFF", 2) }}
              />
            ) : null}
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}
