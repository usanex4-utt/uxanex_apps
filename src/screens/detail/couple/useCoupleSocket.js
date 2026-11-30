import { useCallback, useEffect, useRef, useState } from "react";
import { openSocket } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { MOODS, rank } from "../../../components/couple/coupleUtils";
import { publishHeartFusion } from "../../../features/two-hearts-one-love/heartFusionEvents";

export function useCoupleSocket({
  partnerUserId,
  currentUserId,
  setMessages,
  setMood,
  setOnline,
  setLastSeen,
  setTyping,
  setConn,
  setInitialLoad,
  setNotice,
  flash,
}) {
  const wsRef = useRef(null);

  useEffect(() => {
    if (!partnerUserId || !currentUserId) return;

    let closed = false;
    let retry = null;
    let ping = null;
    let attempts = 0;
    let hideTimer = null;

    setMessages([]);
    setConn("connecting");
    setInitialLoad(true);

    const wsSend = (obj) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify(obj));
        return true;
      }
      return false;
    };

    const ackRead = (list) =>
      list
        .filter((x) => x.sender_id !== currentUserId && x.id)
        .slice(-20)
        .forEach((x) =>
          wsSend({ type: "message_read", message_id: x.id })
        );

    const connect = () => {
      let ws;
      try {
        ws = openSocket(EP.coupleWs(partnerUserId));
      } catch {
        setConn("closed");
        setInitialLoad(false);
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        attempts = 0;
        setConn("open");
        if (ping) clearInterval(ping);
        ping = setInterval(() => wsSend({ type: "ping" }), 25000);
      };

      ws.onmessage = (e) => {
        let ev;
        try {
          ev = JSON.parse(e.data);
        } catch {
          return;
        }

        switch (ev.type) {
          case "connected":
            setOnline(!!ev.partner_online);
            setLastSeen(ev.partner_last_seen || null);
            if (ev.mood && MOODS.some((x) => x[0] === ev.mood)) {
              setMood(ev.mood);
            }
            break;

          case "message_history": {
            const list = ev.messages || [];
            setMessages(list.map((x) => ({ ...x, status: "seen" })));
            ackRead(list);
            setInitialLoad(false);
            break;
          }

          case "message": {
            const mine = String(ev.sender_id) === String(currentUserId);
            const msg = {
              id: ev.id ?? ev.message_id,
              client_message_id: ev.client_message_id,
              sender_id: ev.sender_id,
              content: ev.content,
              media_url: ev.media_url,
              media_type: ev.media_type,
              created_at: ev.timestamp || ev.created_at,
              status: mine ? "sent" : undefined,
            };

            setMessages((l) => {
              if (msg.id && l.some((x) => x.id === msg.id)) return l;
              const i =
                mine && msg.client_message_id
                  ? l.findIndex(
                      (x) =>
                        x.client_message_id === msg.client_message_id
                    )
                  : -1;
              if (i >= 0) {
                const c = [...l];
                const prevRank = rank[c[i].status] ?? 0;
                c[i] = {
                  ...c[i],
                  ...msg,
                  pending: false,
                  status: prevRank > rank.sent ? c[i].status : "sent",
                };
                return c;
              }
              return [...l, msg];
            });

            if (!mine && msg.id) {
              wsSend({ type: "message_read", message_id: msg.id });
            }
            break;
          }

          case "message_receipt": {
            const next = ev.status;
            if (!next) break;
            setMessages((l) =>
              l.map((x) => {
                const hit =
                  (ev.message_id && x.id === ev.message_id) ||
                  (ev.client_message_id &&
                    x.client_message_id === ev.client_message_id);
                if (!hit || String(x.sender_id) !== String(currentUserId)) return x;
                const cr = rank[x.status] ?? 0;
                const nr = rank[next] ?? 0;
                const updatedId = ev.message_id ?? x.id;
                return nr > cr
                  ? { ...x, id: updatedId, status: next }
                  : { ...x, id: updatedId };
              })
            );
            break;
          }

          case "typing":
            setTyping(!!(ev.typing ?? ev.is_typing));
            if (hideTimer) clearTimeout(hideTimer);
            if (ev.typing ?? ev.is_typing) {
              hideTimer = setTimeout(() => setTyping(false), 6000);
            }
            break;

          case "presence":
            setOnline(!!(ev.online ?? ev.is_online));
            setLastSeen(ev.last_seen || null);
            if (!(ev.online ?? ev.is_online)) setTyping(false);
            break;

          case "mood":
            if (ev.mood && MOODS.some((x) => x[0] === ev.mood)) {
              setMood(ev.mood);
            }
            break;

          case "heart_fusion_updated":
            publishHeartFusion(ev);
            break;

          case "error":
            flash(ev.message || "Something went wrong");
            if (ev.client_message_id) {
              setMessages((l) =>
                l.filter(
                  (x) => x.client_message_id !== ev.client_message_id
                )
              );
            }
            break;

          default:
            break;
        }
      };

      ws.onerror = () => {};

      ws.onclose = (e) => {
        if (ping) clearInterval(ping);
        if (closed) return;
        if ([1008, 4401, 4403, 4404].includes(e.code)) {
          setConn("denied");
          setNotice(e.reason || "Not allowed to open this chat");
          setInitialLoad(false);
          return;
        }
        setConn("closed");
        attempts += 1;
        const delay = Math.min(1000 * 2 ** attempts, 15000);
        retry = setTimeout(() => {
          setConn("connecting");
          connect();
        }, delay);
      };
    };

    connect();

    const safety = setTimeout(() => {
      setInitialLoad(false);
      setConn((c) => (c === "connecting" ? "closed" : c));
    }, 6000);

    return () => {
      closed = true;
      if (retry) clearTimeout(retry);
      if (ping) clearInterval(ping);
      if (hideTimer) clearTimeout(hideTimer);
      clearTimeout(safety);
      try {
        wsRef.current?.close();
      } catch {}
      wsRef.current = null;
    };
  }, [partnerUserId, currentUserId]);

  const wsSendNow = useCallback((obj) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }, []);

  return { wsRef, wsSendNow };
}