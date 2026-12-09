
import { Platform } from "react-native";
import * as FileSystem from "expo-file-system";

const getCacheKey = (userId) =>
  `utanexa_home_cache_${String(userId)}`;

const getFilePath = (userId) => {
  const safeId = encodeURIComponent(String(userId)).replace(/%/g, "_");
  const directory =
    FileSystem.cacheDirectory || FileSystem.documentDirectory;

  return directory
    ? `${directory}home_cache_${safeId}.json`
    : null;
};

export async function readHomeCache(userId) {
  if (!userId) return null;

  const key = getCacheKey(userId);

  try {
    let raw = null;

    if (Platform.OS === "web") {
      raw = window.localStorage.getItem(key);
    } else {
      const path = getFilePath(userId);
      if (!path) return null;

      const info = await FileSystem.getInfoAsync(path);
      if (!info.exists) return null;

      raw = await FileSystem.readAsStringAsync(path);
    }

    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.log("[HomeCache] Read failed:", error?.message);
    return null;
  }
}

export async function writeHomeCache(userId, data) {
  if (!userId || !data) return;

  const key = getCacheKey(userId);

  try {
    const raw = JSON.stringify(data);

    if (Platform.OS === "web") {
      window.localStorage.setItem(key, raw);
    } else {
      const path = getFilePath(userId);
      if (!path) return;

      await FileSystem.writeAsStringAsync(path, raw);
    }
  } catch (error) {
    console.log("[HomeCache] Write failed:", error?.message);
  }
}

export async function clearHomeCache(userId) {
  if (!userId) return;

  const key = getCacheKey(userId);

  try {
    if (Platform.OS === "web") {
      window.localStorage.removeItem(key);
    } else {
      const path = getFilePath(userId);
      if (path) {
        await FileSystem.deleteAsync(path, { idempotent: true });
      }
    }
  } catch (error) {
    console.log("[HomeCache] Clear failed:", error?.message);
  }
}
