// rehne do — media still FastAPI
// =====================================================
// HELPERS
// =====================================================
export const EMPTY_ARRAY = [];

export const EMPTY_PRESENCE = { online: false, lastSeen: null };

export const messageKey = (x, i) => {
  if (x?.id != null) return `id:${String(x.id)}`;
  if (x?.client_message_id) return `cid:${String(x.client_message_id)}`;
  return `message:${i}`;
};

export const getCoupleSenderId = (message) =>
  message?.sender_id ?? message?.sender?.id ?? message?.sender?.user_id ?? message?.user_id ?? null;

export const buildIdSet = (u) => {
  const set = new Set();
  [u?.id, u?.db_id, u?.user_id, u?.uid].forEach((x) => {
    if (x != null) set.add(String(x));
  });
  return set;
};
