import { Platform } from "react-native";
import { EventEmitter, requireOptionalNativeModule } from "expo-modules-core";

// null on iOS / web / Expo Go, so every call below is safe there.
const native =
  Platform.OS === "android"
    ? requireOptionalNativeModule("IncomingCall")
    : null;

const emitter = native ? new EventEmitter(native) : null;

export default {
  isAvailable: !!native,
  show: (data) => native?.show(data),
  cancel: (callId) => native?.cancel(callId || ""),
  consumePendingAction: () => native?.consumePendingAction() ?? null,
  isLockScreenCall: () => native?.isLockScreenCall?.() ?? false,
  endLockScreenCall: () => native?.endLockScreenCall?.(),
  startOngoing: (video) => native?.startOngoing(!!video),
  stopOngoing: () => native?.stopOngoing(),
  canUseFullScreenIntent: () => native?.canUseFullScreenIntent() ?? true,
  openFullScreenIntentSettings: () => native?.openFullScreenIntentSettings(),
  consumePendingChat: () => native?.consumePendingChat() ?? null,
  addChatOpenListener: (listener) =>
    emitter?.addListener("onChatOpen", listener) ?? { remove() {} },
  addActionListener: (listener) =>
    emitter?.addListener("onCallAction", listener) ?? { remove() {} },
};
