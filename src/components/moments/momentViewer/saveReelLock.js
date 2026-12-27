import { Platform } from "react-native";
import * as FileSystem from "expo-file-system";

const STORAGE_KEY = "utanexa-reel-moment-locks";

// Remembers that this Moment was already uploaded as a Reel.
export async function saveReelLock(viewerId, momentId) {
  const lockPath =
    (FileSystem.documentDirectory || FileSystem.cacheDirectory) + STORAGE_KEY + ".json";
  let savedLocks = {};
  try {
    if (Platform.OS === "web")
      savedLocks = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
    else savedLocks = JSON.parse((await FileSystem.readAsStringAsync(lockPath)) || "{}");
  } catch {}
  savedLocks[String(viewerId || "unknown") + ":" + String(momentId)] = Date.now();
  try {
    if (Platform.OS === "web") window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedLocks));
    else await FileSystem.writeAsStringAsync(lockPath, JSON.stringify(savedLocks));
  } catch (storageError) {
    console.warn(
      "Could not persist Moment Reel upload lock:",
      storageError?.message || storageError,
    );
  }
}
