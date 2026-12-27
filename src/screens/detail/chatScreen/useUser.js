import { useEffect, useMemo, useState } from "react";
import { useCall } from "../../../context/CallContext";
import { useIsFocused } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "../../../context/AuthContext";
import {
  selectAllConnections,
  selectChatByPeer,
  selectChatTyping,
  selectChatPresence,
  selectChatConnected,
} from "../../../store/selectors";
import {
  EMPTY_ARRAY,
  EMPTY_PRESENCE,
  getUserIds,
  getPrimaryUserId,
  getDbUserId,
  sameId,
} from "./helpers";

export function useUser({ route }) {
  const { initiateCall } = useCall();
  const isFocused = useIsFocused();
  const { user } = useAuth();
  const dispatch = useDispatch();

  const currentUserIds = useMemo(() => getUserIds(user), [user]);
  const currentUserId = getPrimaryUserId(user);
  const currentDbId = getDbUserId(user);

  // =====================================================
  // PEER RESOLUTION (FIXED)
  // =====================================================

  // Connections list from Redux
  const connectionsList = useSelector(selectAllConnections) || EMPTY_ARRAY;

  // Route user ID (string or number, from any of the possible params)
  const routeUserId = useMemo(
    () => route?.params?.userId ?? route?.params?.user_id ?? route?.params?.id ?? null,
    [route?.params?.userId, route?.params?.user_id, route?.params?.id],
  );

  // Route param may be a real object OR a stringified object (web reload)
  const peerFromParam = useMemo(() => {
    const routeUser = route?.params?.user;

    if (routeUser && typeof routeUser === "object" && !Array.isArray(routeUser)) {
      return routeUser;
    }

    if (typeof routeUser === "string") {
      try {
        const parsed = JSON.parse(routeUser);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        // not JSON — ignore
      }
    }

    return null;
  }, [route?.params?.user]);

  // Resolve peer from connections when no param object was passed
  const peerFromConnections = useMemo(() => {
    if (peerFromParam) return null;
    if (routeUserId == null) return null;
    if (!connectionsList.length) return null;

    return (
      connectionsList.find(
        (c) =>
          sameId(c?.id, routeUserId) ||
          sameId(c?.db_id, routeUserId) ||
          sameId(c?.user_id, routeUserId),
      ) || null
    );
  }, [peerFromParam, routeUserId, connectionsList]);

  // Single source of truth for peer
  const peer = useMemo(() => {
    if (peerFromParam) return peerFromParam;
    if (peerFromConnections) return peerFromConnections;
    if (routeUserId != null) return { user_id: String(routeUserId) };
    return {};
  }, [peerFromParam, peerFromConnections, routeUserId]);

  const peerId = getPrimaryUserId(peer);

  // =====================================================
  // PEER FOR CALL — FIXED
  // =====================================================
  const peerForCall = useMemo(() => {
    const rawPeer = peer && typeof peer === "object" ? peer : {};

    const candidates = [rawPeer.id, rawPeer.db_id, rawPeer.numeric_id, rawPeer.user_id];

    let numericPeerId = null;
    for (const candidate of candidates) {
      if (candidate === null || candidate === undefined || candidate === "") continue;
      const n = Number(candidate);
      if (Number.isFinite(n) && n > 0) {
        numericPeerId = n;
        break;
      }
    }

    if (numericPeerId === null) return null;

    return {
      id: numericPeerId,
      name: rawPeer.name || rawPeer.username || "User",
      photo: rawPeer.profile_photo || null,
    };
  }, [peer]);

  useEffect(() => {
    if (!peerForCall) {
      console.warn("🎯 peerForCall: invalid numeric id — call will fail", {
        peer,
        routeUserId,
      });
    }
  }, [peerForCall, peer, routeUserId]);

  // =====================================================
  // REDUX — Node chat state
  // =====================================================

  const peerNumericId = peerForCall?.id ?? null;

  const messages = useSelector((s) =>
    peerNumericId ? selectChatByPeer(s, peerNumericId) : EMPTY_ARRAY,
  );
  const pinnedMessages = useMemo(
    () =>
      messages
        .filter((message) => message?.is_pinned && !message?.is_deleted)
        .sort(
          (a, b) =>
            new Date(b.pinned_at || b.created_at || 0).getTime() -
            new Date(a.pinned_at || a.created_at || 0).getTime(),
        ),
    [messages],
  );
  // O(1) reply lookup instead of scanning every message for every row
  const messagesById = useMemo(() => new Map(messages.map((m) => [String(m.id), m])), [messages]);
  const latestPinnedMessage = pinnedMessages[0] || null;

  const typing = useSelector((s) => (peerNumericId ? selectChatTyping(s, peerNumericId) : false));
  const presence = useSelector((s) =>
    peerNumericId ? selectChatPresence(s, peerNumericId) : EMPTY_PRESENCE,
  );
  const wsConnected = useSelector(selectChatConnected);

  const online = presence.online;
  const lastSeen = presence.lastSeen;

  // =====================================================
  // LOCAL STATE
  // =====================================================

  const [loading, setLoading] = useState(true);

  return {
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
  };
}
