import {
  View,
  Text,
  Pressable,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { EMOJIS } from "../../../components/chat/chatUtils";
import ChatMessage from "../../../components/chat/ChatMessage";
import ChatComposer from "../../../components/chat/ChatComposer";
import ChatSkeleton from "../../../components/chat/ChatSkeleton";
import { sameId, isMyMessage } from "./helpers";
import { renderReactionToast } from "./renderReactionToast";

export function renderKeyboardAvoidingView({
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
}) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1"
    >
      {loading && messages.length === 0 ? (
        <ChatSkeleton isCouple={false} />
      ) : (
        <FlatList
          ref={listRef}
          style={{ flex: 1, zIndex: 0, elevation: 0 }}
          removeClippedSubviews={false}
          data={displayMessages}
          keyExtractor={(m, i) => String(m.id ?? `row-${i}`)}
          initialNumToRender={15}
          maxToRenderPerBatch={10}
          windowSize={7}
          showsVerticalScrollIndicator={false}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            listRef.current?.scrollToOffset({
              offset: averageItemLength * index,
              animated: false,
            });

            setTimeout(() => {
              listRef.current?.scrollToIndex({
                index,
                animated: true,
                viewPosition: 0.5,
                viewOffset: 0,
              });
            }, 350);
          }}
          keyboardShouldPersistTaps="handled"
          onScroll={(event) => {
            const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
            const distanceFromBottom =
              contentSize.height - (contentOffset.y + layoutMeasurement.height);
            const nearBottom = distanceFromBottom < 100;
            isNearBottomRef.current = nearBottom;
            setShowLatestArrow(!nearBottom && messages.length > 0);
          }}
          onContentSizeChange={() => {
            if (!didInitialScrollRef.current) {
              requestAnimationFrame(() => {
                listRef.current?.scrollToEnd({ animated: false });
                didInitialScrollRef.current = true;
                isNearBottomRef.current = true;
                setShowLatestArrow(false);
              });
            }
          }}
          onScrollBeginDrag={() => {
            closeAll();
            Keyboard.dismiss();
          }}
          contentContainerClassName="px-3.5 pb-3 gap-1.5"
          ListHeaderComponent={
            <View>
              <ChatMessage.Header peer={peer} name={name} />
            </View>
          }
          ListEmptyComponent={
            query ? (
              <Text className="text-[#8493ab] text-center mt-10 text-[13px]">
                No messages match "{query}"
              </Text>
            ) : null
          }
          renderItem={({ item: message }) => {
            if (message._dateSeparator) {
              return <ChatMessage.DateSeparator label={message.label} />;
            }

            const isMine = isMyMessage(message, currentUserIds);

            return (
              <View
                style={{
                  width: "100%",
                  zIndex: reactionPickerMessageId === String(message.id) ? 1000 : 0,
                  elevation: reactionPickerMessageId === String(message.id) ? 20 : 0,
                  flexDirection: "row",
                  justifyContent: isMine ? "flex-end" : "flex-start",
                  alignItems: "flex-end",
                }}
              >
                <ChatMessage
                  message={message}
                  me={user}
                  peerName={peer?.name || peer?.username || "Chat"}
                  isMine={isMine}
                  replyMessage={
                    message.reply_to_message_id != null
                      ? messagesById.get(String(message.reply_to_message_id))
                      : undefined
                  }
                  onJumpToMessage={onRowJump}
                  highlighted={String(message.id) === highlightedMessageId}
                  onDelete={del}
                  onRetryUpload={onRetryUpload}
                  onPin={togglePinMessage}
                  onReply={onRowReply}
                  onEdit={onRowEdit}
                  onReact={onRowReact}
                  onReactionPress={showReactionPopup}
                  onReactionPickerOpen={onRowPickerOpen}
                  onReactionPickerClose={onRowPickerClose}
                  reactionPickerDismissSignal={reactionPickerDismissSignal}
                  onSelect={toggleMessageSelection}
                  isSelected={selectedMessages.some((item) => sameId(item.id, message.id))}
                  isSelectionMode={isSelectionMode}
                />
              </View>
            );
          }}
        />
      )}

      {reactionPickerActive ? (
        <Pressable
          onPress={() => {
            setReactionPickerActive(false);
            setReactionPickerDismissSignal((value) => value + 1);
          }}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            elevation: 0,
          }}
        />
      ) : null}

      {!searchOpen ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 150,
            zIndex: 10,
          }}
        >
          <LinearGradient
            colors={["rgba(0,0,0,0.88)", "rgba(0,0,0,0.52)", "rgba(0,0,0,0)"]}
            locations={[0, 0.48, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {showLatestArrow && !searchOpen ? (
        <Pressable
          onPress={() => {
            listRef.current?.scrollToEnd({ animated: true });
            isNearBottomRef.current = true;
            setShowLatestArrow(false);
          }}
          accessibilityRole="button"
          accessibilityLabel="Jump to latest message"
          className="absolute right-5 bottom-[88px] p-2 items-center justify-center"
        >
          <Ionicons name="arrow-down" size={27} color="#ffffff" />
        </Pressable>
      ) : null}

      {typing && !error ? <ChatMessage.TypingIndicator /> : null}

      {emojiOpen && emojiPanelAbove ? (
        <ChatMessage.EmojiPicker
          emojis={EMOJIS}
          onPick={(emoji) => setText((prev) => prev + emoji)}
          onClose={() => setEmojiOpen(false)}
          onSwapPosition={() => setEmojiPanelAbove(false)}
        />
      ) : null}

      {renderReactionToast({
        reactionToast,
        reactionToastOpacity,
        peerNumericId,
        dispatch,
        setReactionToast,
      })}

      <ChatComposer
        text={text}
        editingMessage={editingMessage}
        onCancelEdit={() => {
          setEditingMessage(null);
          setText("");
        }}
        replyingTo={replyingTo}
        replyingToName={replyingTo ? (isMyMessage(replyingTo, currentUserIds) ? "You" : name) : ""}
        inputRef={inputRef}
        onCancelReply={() => setReplyingTo(null)}
        onChange={onChange}
        onSend={() => send()}
        canSend={canSend}
        sending={sending}
        emojiOpen={emojiOpen}
        attachOpen={attachOpen}
        onToggleEmoji={() => {
          closeAll();
          Keyboard.dismiss();
          setEmojiOpen((v) => !v);
        }}
        onToggleAttach={() => {
          setMenuOpen(false);
          Keyboard.dismiss();
          setEmojiOpen(false);
          setAttachOpen(true);
        }}
        onCloseAttach={() => setAttachOpen(false)}
        onCamera={() => {
          setAttachOpen(false);
          setPrivateCameraOpen(true);
        }}
        onPickMedia={media.pickMedia}
        onPickDocument={media.pickDocument}
        onPickAudio={media.pickAudio}
        recording={media.recording}
        recMs={media.recMs}
        onStartRec={media.startRec}
        onStopRec={media.stopRec}
      />

      {emojiOpen && !emojiPanelAbove ? (
        <ChatMessage.EmojiPicker
          emojis={EMOJIS}
          onPick={(emoji) => setText((prev) => prev + emoji)}
          onClose={() => setEmojiOpen(false)}
          onSwapPosition={() => setEmojiPanelAbove(true)}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}
