// =====================================================
// ID HELPERS
// =====================================================
export const EMPTY_ARRAY = [];

export const EMPTY_PRESENCE = { online: false, lastSeen: null };

export const getUserIds = (user) => {
  if (!user) return [];
  const values = [user.id, user.db_id, user.user_id, user.uid];
  return [
    ...new Set(values.filter((id) => id !== null && id !== undefined && id !== "").map(String)),
  ];
};

export const getPrimaryUserId = (user) => {
  if (!user) return null;
  return user.user_id ?? user.id ?? user.db_id ?? user.uid ?? null;
};

/**
 * DB integer id (for socket messages, calls, Redux keys).
 * PREFER numeric fields first — `id` may be a string like "USR123".
 * Returns a finite Number or null.
 */
export const getDbUserId = (user) => {
  if (!user) return null;

  const candidates = [user.db_id, user.numeric_id, user.user_id, user.id, user.uid];

  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined || candidate === "") continue;
    const n = Number(candidate);
    if (Number.isFinite(n)) return n;
  }

  console.warn("🎯 peerForCall: could not resolve numeric id from peer:", user);
  return null;
};

export const getMessageSenderIds = (message) => {
  if (!message) return [];
  const values = [
    message.sender_id,
    message.sender?.id,
    message.sender?.db_id,
    message.sender?.user_id,
    message.user_id,
    message.user?.id,
    message.user?.user_id,
  ];
  return [
    ...new Set(values.filter((id) => id !== null && id !== undefined && id !== "").map(String)),
  ];
};

export const sameId = (a, b) => {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return String(a) === String(b);
};

export const isMyMessage = (message, currentUserIds) => {
  if (!message || !currentUserIds?.length) return false;
  const senderIds = getMessageSenderIds(message);
  return senderIds.some((senderId) => currentUserIds.some((myId) => sameId(senderId, myId)));
};

// =====================================================
// UTIL
// =====================================================
export function formatDateLabel(iso) {
  if (!iso) return "Earlier";
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z");
  if (isNaN(d)) return "Earlier";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(d, today)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
