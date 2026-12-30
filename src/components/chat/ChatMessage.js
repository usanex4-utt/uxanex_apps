import React, { memo, useState, useEffect, useRef } from "react";
import { Linking, PanResponder, Animated, Platform, useWindowDimensions } from "react-native";

import { absUrl } from "../../api/client";
import {
  COLORS,
  Header,
  DateSeparator,
  TypingIndicator,
  getCallEvent,
} from "./chatMessage/helpers";
import { EmojiPicker } from "./chatMessage/EmojiPicker";
import { renderSwipeableBubble } from "./chatMessage/renderSwipeableBubble";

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
    const highlightOpacity = useRef(new Animated.Value(0)).current;

    const [imageViewerOpen, setImageViewerOpen] = useState(false);
    const [imageViewerHeaderVisible, setImageViewerHeaderVisible] = useState(true);
    const [reactionPopupOpen, setReactionPopupOpen] = useState(false);
    const [fullEmojiPickerOpen, setFullEmojiPickerOpen] = useState(false);
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const messageRowRef = useRef(null);
    const messageBubbleRef = useRef(null);
    const [reactionPopupPosition, setReactionPopupPosition] = useState({
      left: 10,
      top: 100,
      width: 320,
    });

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

    // Call log entries are stored as text but must never be editable.
    const canEdit = isMine && !!m?.content && !m?.media_url && !m?.media_type && !getCallEvent(m?.content);

    const swipeResponder = React.useMemo(
      () =>
        PanResponder.create({
          onMoveShouldSetPanResponderCapture: (_, gesture) => {
            const horizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15;

            const replySwipe = gesture.dx > 8;
            const editSwipe =
              gesture.dx < -8 && canEdit;

            return horizontal && (replySwipe || editSwipe);
          },

          onMoveShouldSetPanResponder: (_, gesture) => {
            const horizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15;

            const replySwipe = gesture.dx > 8;
            const editSwipe =
              gesture.dx < -8 && canEdit;

            return horizontal && (replySwipe || editSwipe);
          },

          onPanResponderTerminationRequest: () => false,

          onPanResponderMove: (_, gesture) => {
            const minX = canEdit ? -80 : 0;

            swipeX.setValue(Math.max(minX, Math.min(gesture.dx, 80)));
          },

          onPanResponderRelease: (_, gesture) => {
            const horizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15;

            if (horizontal && gesture.dx >= 45) {
              onReply?.(m);
            } else if (horizontal && gesture.dx <= -45 && canEdit) {
              onEdit?.(m);
            }

            resetSwipe();
          },

          onPanResponderTerminate: resetSwipe,
        }),
      [m, isMine, onReply, onEdit, swipeX],
    );

    const callEvent = getCallEvent(m?.content);
    const isCallEvent = !!callEvent;
    // -------------------------------------------------
    // MEDIA URL
    // -------------------------------------------------

    const url = m.media_url ? absUrl(m.media_url) : null;

    const hasMedia = !!m.media_url && ["image", "video"].includes(m.media_type);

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
      backgroundColor: hasMedia && !m.content
        ? "transparent"
        : isMine
          ? COLORS.outgoing
          : COLORS.incoming,

      // Photo/video-only messages should not have an outer four-sided frame.
      borderWidth: hasMedia && !m.content ? 0 : 1,

      borderColor: hasMedia && !m.content
        ? "transparent"
        : isMine
          ? COLORS.outgoingBorder
          : COLORS.incomingBorder,

      alignSelf: isMine ? "flex-end" : "flex-start",

      maxWidth: "80%",
      ...(isMine
        ? {
            shadowColor: "#4C9AFF",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.22,
            shadowRadius: 6,
            elevation: 3,
          }
        : {}),
    };

    return renderSwipeableBubble({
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
    });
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
    prev.isSelectionMode === next.isSelectionMode,
);

// =====================================================
// ATTACHED COMPONENTS
// =====================================================

Message.Header = Header;
Message.DateSeparator = DateSeparator;
Message.TypingIndicator = TypingIndicator;
Message.EmojiPicker = EmojiPicker;

export default Message;
