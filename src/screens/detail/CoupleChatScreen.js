// src/screens/detail/CoupleChatScreen.js
import { useEffect, useRef, useState, useCallback, useMemo } from "react";

import { useIsFocused } from "@react-navigation/native";
import { useSelector } from "react-redux";

import { useAuth } from "../../context/AuthContext";

import PartnerPicker from "../../components/couple/PartnerPicker";

import {
  MOODS,
  BY_MOOD,
  GENERIC,
  QUESTIONS,
  GAMES,
  pick3,
} from "../../components/couple/coupleUtils";

// ✅ NEW — Node chat
import { chatController } from "../../store/controllers/chatController";
import {
  selectChatByPeer,
  selectChatTyping,
  selectChatPresence,
  selectChatConnected,
} from "../../store/selectors";

import { EMPTY_ARRAY, EMPTY_PRESENCE, buildIdSet } from "./coupleChatScreen/helpers";
import { renderCoupleChat } from "./coupleChatScreen/renderCoupleChat";
import { useMedia } from "./coupleChatScreen/useMedia";
// =====================================================
// SCREEN
// =====================================================

export default function CoupleChatScreen({ navigation, route }) {
  const isFocused = useIsFocused();

  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  const { user } = useAuth();

  // =====================================================
  // CURRENT USER
  // =====================================================

  const currentUserId = useMemo(
    () => user?.id ?? user?.db_id ?? user?.user_id ?? user?.uid ?? null,
    [user],
  );

  const myIds = useMemo(() => buildIdSet(user), [user]);
  const currentUserIdSet = useMemo(() => Array.from(myIds), [myIds]);

  const isMine = useCallback(
    (senderId) => senderId != null && myIds.has(String(senderId)),
    [myIds],
  );

  // =====================================================
  // STATE
  // =====================================================

  const [partner, setPartner] = useState(route.params?.user || null);
  const [connections, setConnections] = useState([]);
  const [initialLoad, setInitialLoad] = useState(true);

  const [text, setText] = useState("");
  const [mood, setMood] = useState("calm");

  const [aiModal, setAiModal] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  const [notice, setNotice] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  // =====================================================
  // REDUX — Node chat state
  // =====================================================

  const peerId = partner?.id ?? partner?.db_id ?? partner?.user_id;
  const peerNumericId = Number(peerId);

  const reduxMessages = useSelector((s) =>
    peerNumericId ? selectChatByPeer(s, peerNumericId) : EMPTY_ARRAY,
  );
  const typing = useSelector((s) => (peerNumericId ? selectChatTyping(s, peerNumericId) : false));
  const presence = useSelector((s) =>
    peerNumericId ? selectChatPresence(s, peerNumericId) : EMPTY_PRESENCE,
  );
  const wsConnected = useSelector(selectChatConnected);

  // Derived state
  const messages = reduxMessages;
  const online = presence.online;
  const lastSeen = presence.lastSeen;
  const conn = wsConnected ? "open" : "connecting";

  // =====================================================
  // REFS
  // =====================================================

  const listRef = useRef(null);
  const typingTimer = useRef(null);
  const typingOn = useRef(false);
  const noticeTimer = useRef(null);
  const notifiedMessageIdsRef = useRef(new Set());
  const notificationReadyRef = useRef(false);
  const historyRequestRef = useRef(false);
  const partnerIdRef = useRef(peerId);

  // =====================================================
  // MOOD
  // =====================================================

  const m = MOODS.find((x) => x[0] === mood) || MOODS[MOODS.length - 1];
  const accent = m[2];
  const bg = m[3];

  // =====================================================
  // NOTICE
  // =====================================================

  const flash = useCallback((msg, ms = 3000) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(msg);
    noticeTimer.current = setTimeout(() => {
      setNotice("");
      noticeTimer.current = null;
    }, ms);
  }, []);

  const closePickers = useCallback(() => {
    setAttachOpen(false);
    setEmojiOpen(false);
  }, []);

  // =====================================================
  // CLEANUP
  // =====================================================

  useEffect(() => {
    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  const { media } = useMedia({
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
  });

  // =====================================================
  // AUTO SCROLL
  // =====================================================

  useEffect(() => {
    const t = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(t);
  }, [messages.length]);

  // =====================================================
  // SEND TEXT
  // =====================================================

  const send = useCallback(
    (bodyRaw) => {
      const body = String(bodyRaw ?? "").trim();
      if (!body) return;
      if (conn !== "open") {
        flash("Connecting… try again in a moment", 2500);
        return;
      }

      chatController.sendMessage({
        peerId: peerNumericId,
        content: body,
      });

      setText("");
      setSuggestions([]);

      typingOn.current = false;
      chatController.setTyping(peerNumericId, false);
    },
    [conn, peerNumericId, flash],
  );

  // =====================================================
  // TYPING
  // =====================================================

  const onChange = useCallback(
    (v) => {
      setText(v);
      if (!peerNumericId) return;

      if (v && !typingOn.current) {
        typingOn.current = true;
        chatController.setTyping(peerNumericId, true);
      }

      if (typingTimer.current) clearTimeout(typingTimer.current);

      typingTimer.current = setTimeout(() => {
        if (typingOn.current) {
          typingOn.current = false;
          chatController.setTyping(peerNumericId, false);
        }
        typingTimer.current = null;
      }, 1800);
    },
    [peerNumericId],
  );

  // =====================================================
  // AI SUGGESTIONS
  // =====================================================

  const askAi = useCallback(
    (action) => {
      setAiModal(false);
      if (action === "question") {
        setSuggestions(pick3(QUESTIONS));
      } else if (action === "game") {
        setSuggestions(pick3(GAMES));
      } else {
        setSuggestions(pick3([...(BY_MOOD[mood] || []), ...GENERIC]));
      }
    },
    [mood],
  );

  // =====================================================
  // PARTNER PICKER
  // =====================================================

  if (!partner || !peerId) {
    return <PartnerPicker connections={connections} navigation={navigation} onPick={setPartner} />;
  }

  const canSend = text.trim().length > 0 && conn === "open" && !uploading;

  // =====================================================
  // UI
  // =====================================================

  return renderCoupleChat({
    bg,
    partner,
    navigation,
    conn,
    typing,
    online,
    lastSeen,
    m,
    accent,
    setAiModal,
    notice,
    initialLoad,
    messages,
    listRef,
    closePickers,
    isMine,
    user,
    suggestions,
    send,
    setSuggestions,
    text,
    onChange,
    canSend,
    uploading,
    media,
    emojiOpen,
    attachOpen,
    setAttachOpen,
    setEmojiOpen,
    aiModal,
    askAi,
  });
}
