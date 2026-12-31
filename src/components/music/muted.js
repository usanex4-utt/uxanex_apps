import { useSyncExternalStore } from "react";

// One mute switch shared by every post, so it stays off/on while scrolling.
let muted = false;
const listeners = new Set();

export const isMuted = () => muted;

export function setMuted(value) {
  muted = value;
  listeners.forEach((listener) => listener(value));
}

export function subscribeMuted(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useMuted = () => useSyncExternalStore(subscribeMuted, isMuted, isMuted);
