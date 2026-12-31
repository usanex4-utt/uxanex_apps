import { View, Text, Pressable, Alert, Share, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import ChatHeader from "../../../components/chat/ChatHeader";
import PrivateChatCamera from "../../../components/chat/PrivateChatCamera";
import { MediaSheet, MenuList } from "../../../components/chat/ChatSheets";
import { isMyMessage } from "./helpers";
import { renderPinnedListVisibleModal } from "./renderPinnedListVisibleModal";
import { renderKeyboardAvoidingView } from "./renderKeyboardAvoidingView";

export function renderChatScreen({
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
}) {
  return (
    <SafeAreaView className="flex-1 bg-[#000000]">
      <ChatHeader
        peer={peer}
        name={name}
        status={status}
        live={live}
        online={online}
        error={error}
        searchOpen={searchOpen}
        query={query}
        setQuery={setQuery}
        setSearchOpen={setSearchOpen}
        onMenu={() => {
          setAttachOpen(false);
          setMenuOpen((v) => !v);
        }}
        onCouple={() => navigation.navigate("CoupleChat", { user: peer })}
        onBack={() => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.navigate("Tabs");
        }}
        onProfile={() => navigation.navigate("UserProfile", { userId: peerId })}
        onCallHistory={() => navigation.navigate("CallHistory", { peerId })}
      />

      {error ? (
        <View className="flex-row items-center px-4 py-2.5 bg-danger/10 border-b border-danger/20">
          <Ionicons name="cloud-offline-outline" size={16} color="#ff6b6b" />
          <Text className="text-danger text-xs flex-1 mx-2.5" numberOfLines={2}>
            {error}
          </Text>
        </View>
      ) : null}

      {latestPinnedMessage ? (
        <Pressable
          onPress={() => {
            if (pinnedMessages.length > 1) setPinnedListVisible(true);
            else jumpToMessage(latestPinnedMessage);
          }}
          android_ripple={{ color: "rgba(255,255,255,0.10)" }}
          style={{
            flexShrink: 0,
            marginHorizontal: 12,
            marginTop: -12,
            marginBottom: 6,
            paddingHorizontal: 13,
            paddingVertical: 10,
            minHeight: 54,
            borderRadius: 12,
            backgroundColor: "#202124",
            borderLeftWidth: 3,
            borderLeftColor: "#B8B8B8",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <Ionicons name="pin" size={18} color="#E0E0E0" />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={{ color: "#BDBDBD", fontSize: 10, fontWeight: "700", letterSpacing: 0.4 }}>
              PINNED MESSAGE
            </Text>
            <Text numberOfLines={1} style={{ color: "#FFFFFF", fontSize: 13, marginTop: 3 }}>
              {latestPinnedMessage.content ||
                (latestPinnedMessage.media_type
                  ? latestPinnedMessage.media_type + " message"
                  : "Message")}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#A0A0A0" />
        </Pressable>
      ) : null}

      {renderKeyboardAvoidingView({
        loading,
        messages,
        listRef,
        displayMessages,
        isNearBottomRef,
        setShowLatestArrow,
        didInitialScrollRef,
        closeAll,
        peer,
        name,
        query,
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
        searchOpen,
        showLatestArrow,
        typing,
        error,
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
        setMenuOpen,
        setAttachOpen,
        setPrivateCameraOpen,
        media,
        onRetryUpload,
      })}

      <PrivateChatCamera
        visible={privateCameraOpen}
        onClose={() => setPrivateCameraOpen(false)}
        onCapture={(file) => send(file)}
      />

      {menuOpen ? (
        <>
          <Pressable className="absolute inset-0" onPress={closeAll} />
          <MenuList
            muted={muted}
            setMuted={setMuted}
            closeAll={closeAll}
            name={name}
            peer={peer}
            onSearch={() => {
              closeAll();
              setSearchOpen(true);
            }}
            onMedia={() => {
              closeAll();
              setMediaOpen(true);
            }}
            onShareContact={async () => {
              closeAll();
              try {
                await Share.share({
                  message: `${name}${peer?.username ? " (@" + peer.username + ")" : ""} on UtaNexa`,
                });
              } catch {}
            }}
            onExportChat={async () => {
              closeAll();
              const exportText = (messages || [])
                .map((m) => {
                  const stamp = m.created_at ? new Date(m.created_at).toLocaleString() : "";
                  const sender = isMyMessage(m, currentUserIds) ? "You" : name;
                  return `[${stamp}] ${sender}: ${m.content || (m.media_type ? "[" + m.media_type + "] " + (m.media_url || "") : "")}`;
                })
                .join("\\n");
              try {
                await Share.share({
                  title: `UtaNexa chat with ${name}`,
                  message: exportText || "No messages to export.",
                });
              } catch {}
            }}
            onClearChat={() => {
              closeAll();
              Alert.alert(
                "Clear chat",
                "Chat clearing is not connected to a supported server action yet. Your messages have not been deleted.",
              );
            }}
            onBlock={() => {
              closeAll();
              Alert.alert(
                "Block user",
                "Blocking is not connected to a supported server action yet. This user has not been blocked.",
              );
            }}
          />
        </>
      ) : null}
      {renderPinnedListVisibleModal({
        pinnedListVisible,
        setPinnedListVisible,
        pinnedMessages,
        jumpToMessage,
      })}
      <Modal
        visible={!!deleteConfirmMessage}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDeleteConfirmMessage(null)}
      >
        <Pressable
          onPress={() => setDeleteConfirmMessage(null)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.48)",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 28,
          }}
        >
          <Pressable
            onPress={() => {}}
            style={{
              width: "100%",
              maxWidth: 320,
              paddingHorizontal: 18,
              paddingTop: 13,
              paddingBottom: 10,
              borderRadius: 16,
              backgroundColor: "#17191D",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 9,
              }}
            >
              <Text style={{ color: "#F2F2F2", fontSize: 17, fontWeight: "600" }}>
                Delete message?
              </Text>
              <Pressable
                onPress={() => setDeleteConfirmMessage(null)}
                hitSlop={10}
                style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}
              >
                <Ionicons name="close-circle" size={27} color="#D8DCE3" />
              </Pressable>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 }}>
              <Pressable
                onPress={confirmDeleteMe}
                style={{
                  flex: 1,
                  minHeight: 42,
                  justifyContent: "center",
                  alignItems: "center",
                  borderRadius: 10,
                  backgroundColor: "rgba(255,255,255,0.07)",
                }}
              >
                <Text style={{ color: "#E5E5E5", fontSize: 14, fontWeight: "500" }}>Delete me</Text>
              </Pressable>
              {isMyMessage(deleteConfirmMessage, currentUserIds) ? (
                <Pressable
                  onPress={confirmDeleteEveryone}
                  style={{
                    flex: 1,
                    minHeight: 42,
                    justifyContent: "center",
                    alignItems: "center",
                    borderRadius: 10,
                    backgroundColor: "rgba(255,255,255,0.07)",
                  }}
                >
                  <Text style={{ color: "#E5E5E5", fontSize: 14, fontWeight: "500" }}>
                    Delete everyone
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <MediaSheet visible={mediaOpen} onClose={() => setMediaOpen(false)} messages={messages} />
    </SafeAreaView>
  );
}
