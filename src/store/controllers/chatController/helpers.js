// =========================================================
// GLOBAL TOAST EMITTER
// =========================================================
export let _showToastFn = null;

/**
 * Bind the NotificationContext's showToast so the controller can
 * surface in-app toasts for messages received while the user is
 * not viewing that chat screen.
 *
 * Call this ONCE from MainNavigation useEffect.
 */
export function bindNotificationEmitter(showToast) {
  _showToastFn = typeof showToast === "function" ? showToast : null;
}

export function _emitGlobalNotification(payload) {
  if (typeof _showToastFn !== "function") return;
  try {
    _showToastFn({
      title: payload.senderName || "New Message",
      message: payload.message || "You have a new message",
      type: payload.type, // "chat" | "couple" | "message_reaction"
      profilePhoto: payload.profilePhoto || null,
      emoji: payload.emoji || null,
      onPress: payload._onPress,
    });
  } catch (e) {
    console.warn("[chatController] toast failed:", e);
  }
}
