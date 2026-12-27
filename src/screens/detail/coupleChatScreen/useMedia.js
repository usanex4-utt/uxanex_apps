import { useEffect, useCallback } from "react";
import { Platform } from "react-native";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { chatController } from "../../../store/controllers/chatController";
import { useCoupleMedia } from "../couple/useCoupleMedia";
import { getCoupleSenderId } from "./helpers";

export function useMedia({
  partnerIdRef,
  peerId,
  setInitialLoad,
  notifiedMessageIdsRef,
  notificationReadyRef,
  setConnections,
  peerNumericId,
  initialLoad,
  messages,
  isMine,
  isFocusedRef,
  partner,
  uploading,
  conn,
  flash,
  setUploading,
  setAttachOpen,
}) {
  // =====================================================
  // PARTNER CHANGE
  // =====================================================

  useEffect(() => {
    if (partnerIdRef.current !== peerId) {
      partnerIdRef.current = peerId;
      setInitialLoad(true);
      notifiedMessageIdsRef.current.clear();
      notificationReadyRef.current = false;
    }
  }, [peerId]);

  // =====================================================
  // PARTNER CONNECTIONS
  // =====================================================

  useEffect(() => {
    let active = true;

    if (peerId) {
      setConnections([]);
      return () => {
        active = false;
      };
    }

    api(EP.connections)
      .then((d) => {
        if (!active) return;
        setConnections(d?.connections || d?.users || []);
      })
      .catch((error) => {
        if (active) {
        }
      });

    return () => {
      active = false;
    };
  }, [peerId]);

  // =====================================================
  // NODE SOCKET — FOCUS + HISTORY
  // =====================================================

  useEffect(() => {
    if (!peerNumericId) return;

    chatController.setFocusedPeer(peerNumericId);
    chatController.loadHistory(peerNumericId, 100);

    const t = setTimeout(() => setInitialLoad(false), 800);

    return () => {
      clearTimeout(t);
      chatController.setFocusedPeer(null);
    };
  }, [peerNumericId]);

  // =====================================================
  // NOTIFICATIONS — incoming when screen unfocused
  // =====================================================

  useEffect(() => {
    if (initialLoad) return;

    if (!notificationReadyRef.current) {
      messages.forEach((message) => {
        const key =
          message.id != null
            ? `id:${message.id}`
            : message.client_message_id
              ? `cid:${message.client_message_id}`
              : null;
        if (key) notifiedMessageIdsRef.current.add(key);
      });
      notificationReadyRef.current = true;
      return;
    }

    messages.forEach((message) => {
      const senderId = getCoupleSenderId(message);
      if (senderId == null) return;
      if (isMine(senderId)) return;

      const key =
        message.id != null
          ? `id:${message.id}`
          : message.client_message_id
            ? `cid:${message.client_message_id}`
            : null;
      if (!key) return;
      if (notifiedMessageIdsRef.current.has(key)) return;

      notifiedMessageIdsRef.current.add(key);
      if (isFocusedRef.current) return;

      const emitter = globalThis.chatNotificationEmitter;
      if (!emitter?.notify) return;

      const senderName = partner?.full_name || partner?.name || partner?.username || "Your partner";
      const content =
        message.content ||
        (message.media_type?.startsWith("image/")
          ? "📷 Photo"
          : message.media_type?.startsWith("video/")
            ? "🎥 Video"
            : message.media_url
              ? "📎 Attachment"
              : "New message");

      try {
        emitter.notify({
          type: "couple",
          senderName,
          message: content,
          messageContent: content,
          messageId: message.id,
          peer: partner,
        });
      } catch (error) {}
    });
  }, [messages, initialLoad, partner, isMine]);

  // =====================================================
  // MEDIA — still uses FastAPI upload
  // =====================================================

  const uploadAndSend = useCallback(
    async (file) => {
      if (!file || uploading) return;
      if (conn !== "open") {
        flash("Connecting… try again in a moment", 2500);
        return;
      }

      setUploading(true);
      try {
        const fd = new FormData();
        const filename = file.name || "upload.bin";
        const mimeType = file.type || "application/octet-stream";

        if (Platform.OS === "web") {
          const response = await fetch(file.uri);
          const blob = await response.blob();
          fd.append("file", new File([blob], filename, { type: mimeType }));
        } else {
          fd.append("file", { uri: file.uri, name: filename, type: mimeType });
        }

        // Upload to FastAPI (unchanged)
        const d = await api(EP.coupleUploadMedia, { method: "POST", form: fd });
        if (!d?.success || !d?.media_url) {
          throw new Error(d?.message || "Upload failed");
        }

        // Send via Node
        chatController.sendMessage({
          peerId: peerNumericId,
          content: "",
          mediaUrl: d.media_url,
          mediaType: d.media_type || mimeType,
        });
      } catch (error) {
        flash(error?.message || "Failed to send media", 3500);
      } finally {
        setUploading(false);
      }
    },
    [conn, uploading, flash, peerNumericId],
  );

  const media = useCoupleMedia({
    uploadAndSend,
    closeAttach: () => setAttachOpen(false),
  });

  return { media };
}
