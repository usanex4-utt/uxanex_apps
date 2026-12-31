import { useCallback, useMemo } from "react";
import { Platform, Alert } from "react-native";
import { api, uploadMultipartWithProgress } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { bumpConnectionActivity } from "../../../store/slices/connectionsSlice";
import { usePrivateChatMedia } from "../usePrivateChatMedia";
import { chatController } from "../../../store/controllers/chatController";
import { chatMessageDeleted, chatUploadStarted, chatUploadProgress, chatUploadFailed } from "../../../store/slices/chatSlice";
import { sameId, formatDateLabel } from "./helpers";

export function useChatActions({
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
}) {
  // =====================================================
  // TYPING
  // =====================================================

  const sendTyping = useCallback(
    (enabled) => {
      if (!shareTyping) return;
      if (!peerNumericId) return;
      const socket = presenceSocketRef.current;
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "typing", typing: !!enabled }));
      }
    },
    [shareTyping, peerNumericId],
  );

  const onChange = useCallback(
    (value) => {
      setText(value);
      if (!peerNumericId) return;

      if (value && !typingOn.current) {
        typingOn.current = true;
        sendTyping(true);
      }

      if (typingTimer.current) clearTimeout(typingTimer.current);

      typingTimer.current = setTimeout(() => {
        if (typingOn.current) {
          typingOn.current = false;
          sendTyping(false);
        }
        typingTimer.current = null;
      }, 2000);
    },
    [peerNumericId, sendTyping],
  );

  // =====================================================
  // SEND MESSAGE
  // =====================================================

  const send = useCallback(
    async (file, retryMessage = null) => {
      const body = text.trim();
      if ((!body && !file) || sending) return;

      if (!currentDbId) {
        Alert.alert("Auth error", "Please log in again.");
        return;
      }

      if (!peerNumericId) {
        Alert.alert("Chat error", "Receiver ID is missing.");
        return;
      }

      if (wsConnected === false) {
        Alert.alert("Offline", "Connecting to chat server… please retry.");
        return;
      }

      // EDIT EXISTING TEXT MESSAGE
      if (editingMessage) {
        if (file || !body) return;

        setSending(true);
        try {
          const result = await chatController.editMessage({
            peerId: peerNumericId,
            messageId: editingMessage.id,
            content: body,
          });

          if (!result?.success) {
            throw new Error(result?.error || "Message update failed");
          }

          setText("");
          setEditingMessage(null);
          setReplyingTo(null);
          typingOn.current = false;
          sendTyping(false);
        } catch (e) {
          Alert.alert("Edit failed", e.message || "Could not update message");
        } finally {
          setSending(false);
        }
        return;
      }

      const replyId =
        replyingTo?.id && !String(replyingTo.id).startsWith("tmp")
          ? String(replyingTo.id)
          : undefined;

      setSending(true);
      setEmojiOpen(false);

      let activeUploadId = null;
      try {
        if (file) {
          const clientMessageId = retryMessage?.client_message_id || ('upload_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8));
          activeUploadId = clientMessageId;
          const formData = new FormData();

          if (Platform.OS === "web") {
            const response = await fetch(file.uri);
            const blob = await response.blob();
            formData.append(
              "file",
              new File([blob], file.name || "upload.bin", {
                type: file.type || blob.type || "application/octet-stream",
              }),
            );
          } else {
            formData.append("file", file);
          }

          const fileMime = String(file.type || "").toLowerCase();
          const fileName = String(file.name || file.fileName || file.uri || "").split("?")[0].split("#")[0];
          const mediaTypeGuess = fileMime.startsWith("video/") || /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(fileName) ? "video"
            : fileMime.startsWith("image/") || /\.(jpe?g|png|webp|gif)$/i.test(fileName) ? "image"
            : fileMime.startsWith("audio/") || /\.(mp3|m4a|aac|wav|ogg|opus)$/i.test(fileName) ? "audio" : "document";
          if (!retryMessage) dispatch(chatUploadStarted({
            id: clientMessageId,
            client_message_id: clientMessageId,
            sender_id: currentDbId,
            receiver_id: peerNumericId,
            content: body,
            media_url: file.uri,
            media_type: mediaTypeGuess,
            uploadFile: file,
            created_at: new Date().toISOString(),
            is_read: 0,
            is_delivered: 0,
          }));
          const upload = await uploadMultipartWithProgress(EP.chatUpload, formData, (progress) => {
            dispatch(chatUploadProgress({ client_message_id: clientMessageId, progress }));
          });

          if (!upload?.success || !upload?.media_url || !upload?.media_type) {
            throw new Error("Upload failed");
          }

          const sent = await chatController.sendMessage({
            peerId: peerNumericId,
            // Media-only messages should not expose the device filename in the chat.
            content: body,
            mediaUrl: upload.media_url,
            mediaType: (() => {
              // Prefer a real MIME type or the selected filename extension over
              // a generic backend label such as "document".
              const candidates = [file.type, upload.media_type, file.name]
                .map((value) => String(value || "").toLowerCase());
              if (candidates.some((value) => value === "video" || value.startsWith("video/") || /\\.(mp4|mov|webm|m4v|3gp|mkv)$/.test(value))) return "video";
              if (candidates.some((value) => value === "image" || value.startsWith("image/") || /\\.(jpe?g|png|webp|gif)$/.test(value))) return "image";
              if (candidates.some((value) => value === "audio" || value.startsWith("audio/") || /\\.(mp3|m4a|aac|wav|ogg|opus)$/.test(value))) return "audio";
              return upload.media_type || "document";
            })(),
            replyToMessageId: replyId,
            clientMessageId,
          });
          if (!sent?.success) throw new Error(sent?.error || "Message was not saved");
        } else {
          const sent = await chatController.sendMessage({
            peerId: peerNumericId,
            content: body,
            replyToMessageId: replyId,
          });
          if (!sent?.success) {
            throw new Error(sent?.error || "Message was not saved");
          }
        }

        setText("");
        setReplyingTo(null);
        typingOn.current = false;
        sendTyping(false);

        dispatch(
          bumpConnectionActivity({
            userId: peerNumericId,
            lastMessageAt: new Date().toISOString(),
          }),
        );
      } catch (e) {
        if (activeUploadId) dispatch(chatUploadFailed({ client_message_id: activeUploadId, error: e?.message || "Upload failed" }));
        Alert.alert("Not sent", e.message || "Could not send");
      } finally {
        setSending(false);
      }
    },
    [
      text,
      sending,
      currentDbId,
      peerNumericId,
      wsConnected,
      replyingTo,
      editingMessage,
      sendTyping,
      dispatch,
    ],
  );

  const media = usePrivateChatMedia({
    uploadAndSend: (file) => send(file),
    closeAttach: () => setAttachOpen(false),
  });

  // =====================================================
  // SELECTION
  // =====================================================

  const toggleMessageSelection = useCallback((message) => {
    setSelectedMessages((previous) => {
      const exists = previous.some((item) => sameId(item.id, message.id));
      if (exists) {
        return previous.filter((item) => !sameId(item.id, message.id));
      }
      return [...previous, message];
    });
  }, []);

  // =====================================================
  // DELETE
  // =====================================================

  const del = useCallback((message) => {
    if (!message?.id) return;
    // Delete me is available for both sent and received messages.
    // Delete everyone remains restricted to messages sent by this account.
    setDeleteConfirmMessage(message);
  }, []);

  const confirmDeleteMe = useCallback(() => {
    const message = deleteConfirmMessage;
    if (!message?.id) return;

    // Delete me is a local-only action: remove this message from the
    // current user's chat state without calling the server or notifying
    // the other participant.
    dispatch(
      chatMessageDeleted({
        peerId: peerNumericId,
        message_id: message.id,
      }),
    );
    setDeleteConfirmMessage(null);
  }, [deleteConfirmMessage, peerNumericId, dispatch]);

  const confirmDeleteEveryone = useCallback(async () => {
    const message = deleteConfirmMessage;
    if (!message?.id) return;
    const messageKey = String(message.id);
    if (deletingMessageIdsRef.current.has(messageKey)) return;
    deletingMessageIdsRef.current.add(messageKey);
    setDeleteConfirmMessage(null);
    try {
      const result = await api(EP.chatDelete(message.id), { method: "POST" });
      if (result?.success !== true) {
        throw new Error(result?.message || "Server could not delete this message.");
      }
      // Remove from the visible chat immediately. Do not reload the list here:
      // a concurrent cached history refresh can briefly bring the old item back.
      dispatch(
        chatMessageDeleted({
          peerId: peerNumericId,
          message_id: message.id,
        }),
      );
    } catch (e) {
      Alert.alert(
        "Delete failed",
        e?.message ||
          "Message delete nahi ho paya. Internet connection check karke dobara try karein.",
      );
    } finally {
      deletingMessageIdsRef.current.delete(messageKey);
    }
  }, [deleteConfirmMessage, peerNumericId, messages, dispatch]);

  // =====================================================
  // CLOSE MENUS
  // =====================================================

  const closeAll = useCallback(() => {
    setAttachOpen(false);
    setMenuOpen(false);
  }, []);

  // =====================================================
  // SEARCH / FILTER
  // =====================================================

  const displayMessages = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? messages.filter((m) => (m.content || "").toLowerCase().includes(q))
      : messages;

    const out = [];
    let prevDay = "";

    filtered.forEach((m) => {
      const d = m.created_at ? new Date(m.created_at) : null;
      const key = d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : "unknown";
      if (key !== prevDay) {
        out.push({
          _dateSeparator: true,
          id: `date-${key}`,
          label: formatDateLabel(m.created_at),
        });
        prevDay = key;
      }
      out.push(m);
    });

    return out;
  }, [messages, query]);

  const jumpToMessage = useCallback(
    (targetMessage) => {
      const targetId = String(targetMessage?.id ?? "");
      if (!targetId) return;

      const index = displayMessages.findIndex(
        (item) => !item._dateSeparator && String(item.id) === targetId,
      );
      if (index < 0) return;

      setHighlightedMessageId(targetId);

      // Wait for the list to finish layout, then center the selected message
      // in the visible chat viewport (not at the top edge).
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          listRef.current?.scrollToIndex({
            index,
            animated: true,
            viewPosition: 0.5,
            viewOffset: 0,
          });
        });
      });

      setTimeout(() => setHighlightedMessageId(null), 2200);
    },
    [displayMessages],
  );

  return {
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
  };
}
