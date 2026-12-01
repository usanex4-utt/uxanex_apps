
import { useCallback, useEffect, useRef } from "react";
import { Alert, Platform } from "react-native";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";

// ======================================================
// CONFIG
// ======================================================

const MESSAGE_ACK_TIMEOUT = 15000;

function makeClientMessageId() {
  return `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function useCoupleSend({
  wsSendNow,
  setMessages,
  setText,
  setSuggestions,
  uploading,
  setUploading,
  conn,
  currentUserId,
  flash,
  setTypingOff,
}) {
  const watchdogTimersRef = useRef(new Map());
  const uploadLockRef = useRef(false);

  // ======================================================
  // CLEAR WATCHDOG
  // ======================================================

  const clearWatchdog = useCallback((cid) => {
    if (!cid) return;

    const timers = watchdogTimersRef.current;

    if (timers.has(cid)) {
      clearTimeout(timers.get(cid));
      timers.delete(cid);
    }
  }, []);

  // ======================================================
  // CLEANUP ALL TIMERS
  // ======================================================

  useEffect(() => {
    return () => {
      watchdogTimersRef.current.forEach((timerId) => {
        clearTimeout(timerId);
      });

      watchdogTimersRef.current.clear();
    };
  }, []);

  // ======================================================
  // MARK MESSAGE FAILED
  // ======================================================

  const markFailed = useCallback(
    (cid) => {
      if (!cid) return;

      clearWatchdog(cid);

      setMessages((list = []) =>
        list.map((message) => {
          if (message.client_message_id !== cid) {
            return message;
          }

          // Already acknowledged by server.
          if (message.pending === false) {
            return message;
          }

          return {
            ...message,
            pending: false,
            status: "failed",
          };
        })
      );
    },
    [clearWatchdog, setMessages]
  );

  // ======================================================
  // MARK MESSAGE SENT AFTER SERVER ACK
  // Call this from your WebSocket ACK/message handler.
  // ======================================================

  const acknowledge = useCallback(
    (cid, serverMessage = null) => {
      if (!cid) return;

      clearWatchdog(cid);

      setMessages((list = []) =>
        list.map((message) => {
          const matches =
            message.client_message_id === cid ||
            message.id === cid;

          if (!matches) return message;

          return {
            ...message,
            ...(serverMessage || {}),
            pending: false,
            status: "sent",
          };
        })
      );
    },
    [clearWatchdog, setMessages]
  );

  // ======================================================
  // WATCHDOG
  // Never mark a message sent without server confirmation.
  // ======================================================

  const armWatchdog = useCallback(
    (cid) => {
      if (!cid) return;

      clearWatchdog(cid);

      const timerId = setTimeout(() => {
        watchdogTimersRef.current.delete(cid);

        setMessages((list = []) =>
          list.map((message) => {
            if (
              message.client_message_id !== cid ||
              !message.pending
            ) {
              return message;
            }

            return {
              ...message,
              pending: false,
              status: "failed",
            };
          })
        );
      }, MESSAGE_ACK_TIMEOUT);

      watchdogTimersRef.current.set(cid, timerId);
    },
    [clearWatchdog, setMessages]
  );

  // ======================================================
  // SEND TEXT MESSAGE
  // ======================================================

  const send = useCallback(
    (bodyRaw) => {
      const body = String(bodyRaw ?? "").trim();

      if (!body) return;

      if (conn !== "open") {
        flash?.("Connecting… try again in a moment", 2500);
        return;
      }

      const cid = makeClientMessageId();

      const optimisticMessage = {
        id: cid,
        client_message_id: cid,
        sender_id: currentUserId,
        content: body,
        pending: true,
        status: "sending",
        created_at: new Date().toISOString(),
      };

      // Optimistic UI update.
      setMessages((list = []) => [
        ...list,
        optimisticMessage,
      ]);

      setText?.("");
      setSuggestions?.([]);
      setTypingOff?.();

      let ok = false;

      try {
        ok = wsSendNow({
          type: "message",
          content: body,
          client_message_id: cid,
          message_type: "text",
        });
      } catch (error) {
        console.warn("Couple text send failed:", error);
      }

      if (!ok) {
        markFailed(cid);
        flash?.("Message not sent. Check your connection.", 2500);
        return;
      }

      // Wait for server confirmation.
      armWatchdog(cid);
    },
    [
      conn,
      currentUserId,
      flash,
      setMessages,
      setText,
      setSuggestions,
      setTypingOff,
      wsSendNow,
      markFailed,
      armWatchdog,
    ]
  );

  // ======================================================
  // UPLOAD AND SEND MEDIA
  // ======================================================

  const uploadAndSend = useCallback(
    async (file) => {
      if (!file || uploading || uploadLockRef.current) {
        return;
      }

      if (conn !== "open") {
        flash?.("Connecting… try again in a moment", 2500);
        return;
      }

      uploadLockRef.current = true;
      setUploading?.(true);

      try {
        const fd = new FormData();

        const filename = file.name || "upload.bin";
        const mimeType =
          file.type || "application/octet-stream";

        if (Platform.OS === "web") {
          const response = await fetch(file.uri);

          if (!response.ok) {
            throw new Error("Could not read selected file.");
          }

          const blob = await response.blob();

          const uploadFile = new File(
            [blob],
            filename,
            {
              type:
                mimeType ||
                blob.type ||
                "application/octet-stream",
            }
          );

          fd.append("file", uploadFile);
        } else {
          fd.append("file", {
            uri: file.uri,
            name: filename,
            type: mimeType,
          });
        }

        // Upload media to backend.
        const d = await api(EP.coupleUploadMedia, {
          method: "POST",
          form: fd,
        });

        if (!d?.success || !d?.media_url) {
          throw new Error(
            d?.message || "Upload failed: media URL missing."
          );
        }

        const cid = makeClientMessageId();

        const resolvedMediaType =
          d.media_type || mimeType;

        const optimisticMessage = {
          id: cid,
          client_message_id: cid,
          sender_id: currentUserId,
          content: "",
          media_url: d.media_url,
          media_type: resolvedMediaType,
          _media_url_cached_at: Date.now(),
          pending: true,
          status: "sending",
          created_at: new Date().toISOString(),
        };

        // Optimistic media message.
        setMessages((list = []) => [
          ...list,
          optimisticMessage,
        ]);

        let ok = false;

        try {
          ok = wsSendNow({
            type: "message",
            client_message_id: cid,
            content: "",
            media_url: d.media_url,
            media_type: resolvedMediaType,
            message_type: "text",
          });
        } catch (error) {
          console.warn("Couple media send failed:", error);
        }

        if (!ok) {
          markFailed(cid);

          flash?.(
            "Media uploaded but message could not be delivered. Check your connection.",
            3500
          );

          return;
        }

        // Wait for server confirmation.
        armWatchdog(cid);
      } catch (error) {
        console.error("Couple media upload error:", error);

        const message =
          error?.message || "Failed to send media.";

        if (Platform.OS === "web") {
          flash?.(message, 3500);
        } else {
          Alert.alert("Error", message);
        }
      } finally {
        uploadLockRef.current = false;
        setUploading?.(false);
      }
    },
    [
      uploading,
      conn,
      currentUserId,
      flash,
      setMessages,
      wsSendNow,
      setUploading,
      markFailed,
      armWatchdog,
    ]
  );

  // ======================================================
  // RETURN
  // ======================================================

  return {
    send,
    uploadAndSend,
    acknowledge,
    markFailed,
    clearWatchdog,
  };
}
