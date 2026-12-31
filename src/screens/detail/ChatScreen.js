import { useCallback, useEffect, useRef, useState } from "react";

import { Animated } from "react-native";

import { seen } from "../../components/chat/chatUtils";

import { chatController } from "../../store/controllers/chatController";
import { renderChatScreen } from "./chatScreen/renderChatScreen";
import { useTogglePinMessage } from "./chatScreen/useTogglePinMessage";
import { useChatActions } from "./chatScreen/useChatActions";
import { useUser } from "./chatScreen/useUser";

// =====================================================
// CHAT SCREEN
// =====================================================

export default function ChatScreen({ navigation, route }) {
  const {
    messages,
    peerNumericId,
    setLoading,
    peerId,
    dispatch,
    currentDbId,
    user,
    wsConnected,
    peer,
    typing,
    online,
    lastSeen,
    latestPinnedMessage,
    pinnedMessages,
    loading,
    currentUserIds,
    messagesById,
  } = useUser({ route });
  const [text, setText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [selectedMessages, setSelectedMessages] = useState([]);
  const [highlightedMessageId, setHighlightedMessageId] = useState(null);
  const isSelectionMode = selectedMessages.length > 0;
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const deletingMessageIdsRef = useRef(new Set());
  const [reactionToast, setReactionToast] = useState(null);
  const [reactionPickerActive, setReactionPickerActive] = useState(false);
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState(null);
  const [reactionPickerDismissSignal, setReactionPickerDismissSignal] = useState(0);
  const reactionToastOpacity = useRef(new Animated.Value(0)).current;
  const reactionToastTimer = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const [attachOpen, setAttachOpen] = useState(false);
  const [privateCameraOpen, setPrivateCameraOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiPanelAbove, setEmojiPanelAbove] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [muted, setMuted] = useState(false);
  const [shareTyping, setShareTyping] = useState(true);

  // =====================================================
  // REFS
  // =====================================================

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimer = useRef(null);
  const typingOn = useRef(false);
  const presenceSocketRef = useRef(null);
  const presencePingRef = useRef(null);
  const presenceReconnectRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const didInitialScrollRef = useRef(false);
  const [showLatestArrow, setShowLatestArrow] = useState(false);
  const [deleteConfirmMessage, setDeleteConfirmMessage] = useState(null);
  const [pinnedListVisible, setPinnedListVisible] = useState(false);

  const { togglePinMessage, showReactionPopup } = useTogglePinMessage({
    peerNumericId,
    setLoading,
    peerId,
    dispatch,
    presenceSocketRef,
    presencePingRef,
    presenceReconnectRef,
    typingOn,
    messagesRef,
    currentDbId,
    user,
    setReactionToast,
    reactionToast,
    reactionToastTimer,
    reactionToastOpacity,
    searchOpen,
    query,
    didInitialScrollRef,
    isNearBottomRef,
    listRef,
    setShowLatestArrow,
    messages,
  });

  // =====================================================
  // CLEANUP
  // =====================================================

  useEffect(() => {
    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, []);

  const {
    displayMessages,
    jumpToMessage,
    closeAll,
    del,
    toggleMessageSelection,
    onChange,
    send,
    media,
    confirmDeleteMe,
    confirmDeleteEveryone,
  } = useChatActions({
    shareTyping,
    peerNumericId,
    presenceSocketRef,
    setText,
    typingOn,
    typingTimer,
    text,
    sending,
    currentDbId,
    wsConnected,
    editingMessage,
    setSending,
    setEditingMessage,
    setReplyingTo,
    replyingTo,
    setEmojiOpen,
    dispatch,
    setAttachOpen,
    setSelectedMessages,
    setDeleteConfirmMessage,
    deleteConfirmMessage,
    deletingMessageIdsRef,
    messages,
    setMenuOpen,
    query,
    setHighlightedMessageId,
    listRef,
  });

  useEffect(() => {
    const targetId = route?.params?.targetMessageId;
    if (!targetId || !displayMessages.length) return;
    const target = displayMessages.find(
      (item) => !item._dateSeparator && String(item.id) === String(targetId),
    );
    if (!target) return;
    jumpToMessage(target);
    const reactionNotificationId = route?.params?.reactionNotificationId;
    if (reactionNotificationId) {
      chatController.markReactionNotificationRead(reactionNotificationId);
      navigation.setParams({ reactionNotificationId: undefined });
    }
    navigation.setParams({ targetMessageId: undefined });
  }, [route?.params?.targetMessageId, displayMessages, jumpToMessage, navigation]);

  // =====================================================
  // STABLE ROW CALLBACKS (keeps memoized ChatMessage rows from re-rendering)
  // =====================================================

  const jumpRef = useRef(jumpToMessage);
  jumpRef.current = jumpToMessage;
  const onRowJump = useCallback((target) => jumpRef.current(target), []);

  const onRetryUpload = useCallback((message) => {
    if (message?.uploadFile) send(message.uploadFile, message);
  }, [send]);

  const onRowReply = useCallback((replyMessage) => {
    setReplyingTo(replyMessage);
    setEmojiOpen(false);
    inputRef.current?.focus();
  }, []);

  const onRowEdit = useCallback((message) => {
    setEditingMessage(message);
    setReplyingTo(null);
    setText(message.content || "");
    setEmojiOpen(false);
    inputRef.current?.focus();
  }, []);

  const onRowReact = useCallback(
    (targetMessage, emoji) => {
      chatController
        .sendReaction({
          peerId: peerNumericId,
          messageId: targetMessage?.id,
          emoji,
        })
        .then((result) => {
          if (!result?.success) {
            console.warn("[chat] reaction save failed:", result?.error);
          }
        });
    },
    [peerNumericId],
  );

  const onRowPickerOpen = useCallback((message) => {
    setReactionPickerMessageId(String(message.id));
    setReactionPickerActive(true);
  }, []);

  const onRowPickerClose = useCallback(() => {
    setReactionPickerActive(false);
    setReactionPickerMessageId(null);
  }, []);

  // =====================================================
  // UI HELPERS
  // =====================================================

  const name = peer.name || peer.username || "Chat";
  const status = error
    ? ""
    : typing
      ? "typing…"
      : online
        ? "Online"
        : seen(lastSeen).replace(/^Last seen\s*/, "");
  const live = !error && (typing || online);

  const canSend = text.trim().length > 0 && !sending && wsConnected;

  // =====================================================
  // RENDER
  // =====================================================

  return renderChatScreen({
    peer,
    name,
    status,
    live,
    online,
    error,
    searchOpen,
    query,
    setQuery,
    setSearchOpen,
    setAttachOpen,
    setMenuOpen,
    navigation,
    peerId,
    latestPinnedMessage,
    pinnedMessages,
    setPinnedListVisible,
    jumpToMessage,
    loading,
    messages,
    listRef,
    displayMessages,
    isNearBottomRef,
    setShowLatestArrow,
    didInitialScrollRef,
    closeAll,
    currentUserIds,
    reactionPickerMessageId,
    user,
    messagesById,
    onRowJump,
    highlightedMessageId,
    del,
    togglePinMessage,
    onRowReply,
    onRowEdit,
    onRowReact,
    showReactionPopup,
    onRowPickerOpen,
    onRowPickerClose,
    reactionPickerDismissSignal,
    toggleMessageSelection,
    selectedMessages,
    isSelectionMode,
    reactionPickerActive,
    setReactionPickerActive,
    setReactionPickerDismissSignal,
    showLatestArrow,
    typing,
    emojiOpen,
    emojiPanelAbove,
    setText,
    setEmojiOpen,
    setEmojiPanelAbove,
    reactionToast,
    reactionToastOpacity,
    peerNumericId,
    dispatch,
    setReactionToast,
    text,
    editingMessage,
    setEditingMessage,
    replyingTo,
    inputRef,
    setReplyingTo,
    onChange,
    send,
    canSend,
    sending,
    attachOpen,
    setPrivateCameraOpen,
    media,
    privateCameraOpen,
    menuOpen,
    muted,
    setMuted,
    setMediaOpen,
    pinnedListVisible,
    deleteConfirmMessage,
    setDeleteConfirmMessage,
    confirmDeleteMe,
    confirmDeleteEveryone,
    mediaOpen,
    onRetryUpload,
  });
}
