import { useCallback, useEffect, useRef } from "react";
import { Alert } from "react-native";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";

/**
 * Text + media send paths for couple chat.
 * Includes the optimistic watchdog to detect stuck messages.
 */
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
  const messagesRef = useRef([]);

  // Keep a ref in sync so timeouts see fresh state.
  // (Parent passes `setMessages` so we mirror it here.)
  useEffect(() => {
    const id = setInterval(() => {
      // no-op; actual sync done via onMessagesChange below
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  const onMessagesChange = useCallback((msgs) => {
    messagesRef.current = msgs;
  }, []);

  const send = useCallback(
    (bodyRaw) => {
      const body = String(bodyRaw ?? "").trim();
      if (!body) return;
      if (conn !== "open") {
        flash("Connecting… try again in a moment", 2500);
        return;
      }

      const cid = `c${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
      const ok = wsSendNow({
        type: "message",
        content: body,
        client_message_id: cid,
        message_type: "text",
      });
      if (!ok) {
        flash("Connecting… try again in a moment", 2500);
        return;
      }

      setTypingOff?.();
      wsSendNow({ type: "typing_stop" });

      setMessages((l) => [
        ...l,
        {
          id: cid,
          client_message_id: cid,
          sender_id: currentUserId,
          content: body,
          pending: true,
          status: "sending",
          created_at: new Date().toISOString(),
        },
      ]);
      setText("");
      setSuggestions([]);

      setTimeout(() => {
        const msg = messagesRef.current.find(
          (mm) => mm.client_message_id === cid
        );
        if (msg && msg.pending) {
          flash("Message not sent. Server is busy or down.", 3500);
          setMessages((list) =>
            list.filter((mm) => mm.client_message_id !== cid)
          );
        }
      }, 10000);
    },
    [conn, currentUserId, flash, setMessages, setText, setSuggestions, wsSendNow, setTypingOff]
  );

  const uploadAndSend = useCallback(
    async (file) => {
      if (uploading) return;
      if (conn !== "open") {
        flash("Connecting… try again in a moment", 2500);
        return;
      }

      setUploading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const d = await api(EP.coupleUploadMedia, { method: "POST", form: fd });

        if (!d?.success || !d?.media_url) {
          throw new Error("Upload succeeded but no media URL returned.");
        }

        const cid = `c${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
        const ok = wsSendNow({
          type: "message",
          client_message_id: cid,
          content: "",
          media_url: d.media_url,
          media_type: d.media_type || file.type,
          message_type: "text",
        });

        if (!ok) {
          flash("Media uploaded but could not deliver — check connection.", 3500);
        }
      } catch (e) {
        Alert.alert("Error", e?.message || "Failed to send media");
      } finally {
        setUploading(false);
      }
    },
    [uploading, conn, flash, wsSendNow, setUploading]
  );

  return { send, uploadAndSend, onMessagesChange };
}