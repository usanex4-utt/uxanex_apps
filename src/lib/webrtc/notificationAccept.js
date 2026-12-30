import { DeviceEventEmitter } from "react-native";

export const ACCEPTED_EVENT = "call:notification-accepted";

// Call ids answered from the system notification, possibly before the group
// invite itself has reached the app.
export const acceptedIds = new Set();

export const acceptedFromNotification = (callId) => {
  acceptedIds.add(callId);
  DeviceEventEmitter.emit(ACCEPTED_EVENT);
};
