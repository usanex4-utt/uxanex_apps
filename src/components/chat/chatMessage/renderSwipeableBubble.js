import { View, Text, Pressable, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { renderReactionPopupOpenModal } from "./renderReactionPopupOpenModal";
import { renderMessageBubble } from "./renderMessageBubble";

export function renderSwipeableBubble({
  messageRowRef,
  swipeResponder,
  isSelected,
  reactionPopupOpen,
  fullEmojiPickerOpen,
  highlightOpacity,
  isMine,
  swipeX,
  m,
  highlightX,
  messageBubbleRef,
  isSelectionMode,
  onSelect,
  setReactionPopupOpen,
  onReactionPickerClose,
  measureReactionPopup,
  setFullEmojiPickerOpen,
  onReactionPickerOpen,
  bubbleStyle,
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
  onReactionPress,
  reactionPopupPosition,
  onReact,
  windowWidth,
  onPin,
  onDelete,
  onRetryUpload,
}) {
  return (
    <View
      ref={messageRowRef}
      {...swipeResponder.panHandlers}
      className="w-full"
      style={{
        backgroundColor: isSelected ? "#FFFFFF0D" : "transparent",
        borderRadius: 12,
        paddingVertical: 4,
        overflow: "visible",
        zIndex: reactionPopupOpen || fullEmojiPickerOpen ? 1000 : 0,
        elevation: reactionPopupOpen || fullEmojiPickerOpen ? 20 : 0,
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
        <Ionicons name="arrow-undo" size={20} color="#CCCCCC" />
      </Animated.View>
      {/* EDIT SWIPE ICON */}

      {isMine && m.content && !m.media_url && !m.media_type && !isCallEvent ? (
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
          <Ionicons name="create-outline" size={20} color="#60A5FA" />
        </Animated.View>
      ) : null}

      {/* MESSAGE BUBBLE */}

      {renderMessageBubble({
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
      })}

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
              <Text style={{ fontSize: 16, marginRight: 3 }}>{reaction.emoji}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {renderReactionPopupOpenModal({
        reactionPopupOpen,
        fullEmojiPickerOpen,
        setReactionPopupOpen,
        setFullEmojiPickerOpen,
        onReactionPickerClose,
        reactionPopupPosition,
        onReact,
        m,
        windowWidth,
        isMine,
        onReply,
        onPin,
        onDelete,
      })}
    </View>
  );
}
