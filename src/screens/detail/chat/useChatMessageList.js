import { useCallback, useMemo, useRef, useState } from "react";
import { parseTime, chatDateLabel } from "../../../components/chat/chatUtils";

/**
 * Derives the display list (with date separators), applies search filter,
 * and manages jump-to-message highlighting.
 */
export function useChatMessageList({ messages, query, listRef }) {
  const [highlightedMessageId, setHighlightedMessageId] = useState(null);
  const highlightTimer = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? messages.filter((m) => (m.content || "").toLowerCase().includes(q))
      : messages;
  }, [messages, query]);

  const displayMessages = useMemo(() => {
    const out = [];
    let prev = "";
    filtered.forEach((m) => {
      const d = parseTime(m.created_at);
      const key = d
        ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
        : "unknown";
      if (key !== prev) {
        out.push({
          _dateSeparator: true,
          id: `date-${key}`,
          label: chatDateLabel(m.created_at),
        });
        prev = key;
      }
      out.push(m);
    });
    return out;
  }, [filtered]);

  const jumpToMessage = useCallback(
    (targetMessage) => {
      const index = displayMessages.findIndex(
        (item) =>
          !item._dateSeparator &&
          String(item.id) === String(targetMessage.id)
      );
      if (index < 0) return;

      setHighlightedMessageId(String(targetMessage.id));
      listRef.current?.scrollToIndex({
        index,
        animated: true,
        viewPosition: 0.5,
      });

      clearTimeout(highlightTimer.current);
      highlightTimer.current = setTimeout(
        () => setHighlightedMessageId(null),
        1200
      );
    },
    [displayMessages, listRef]
  );

  const clearHighlightTimer = useCallback(() => {
    clearTimeout(highlightTimer.current);
  }, []);

  return {
    filtered,
    displayMessages,
    jumpToMessage,
    highlightedMessageId,
    clearHighlightTimer,
  };
}