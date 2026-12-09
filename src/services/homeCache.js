
import { Platform } from "react-native";
import * as FileSystem from "expo-file-system";

const getCacheKey = (userId, section) =>
  `utanexa_home_${section}_${String(userId)}`;

const getFilePath = (userId, section) => {
  const safeId = encodeURIComponent(String(userId)).replace(/%/g, "_");
  const directory =
    FileSystem.documentDirectory || FileSystem.cacheDirectory;

  return directory
    ? `${directory}home_${section}_${safeId}.json`
    : null;
};

export async function readHomeCache(userId, section) {
  if (!userId || !["connections", "moments"].includes(section)) {
    return null;
  }

  try {
    let raw = null;

    if (Platform.OS === "web") {
      raw = window.localStorage.getItem(
        getCacheKey(userId, section)
      );
    } else {
      const path = getFilePath(userId, section);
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

export async function writeHomeCache(userId, section, data) {
  if (!userId || !data || !["connections", "moments"].includes(section)) {
    return;
  }

  try {
    const raw = JSON.stringify(data);

    if (Platform.OS === "web") {
      window.localStorage.setItem(
        getCacheKey(userId, section),
        raw
      );
    } else {
      const path = getFilePath(userId, section);
      if (!path) return;

      await FileSystem.writeAsStringAsync(path, raw);
    }
  } catch (error) {
    console.log("[HomeCache] Write failed:", error?.message);
  }
}

export async function clearHomeCache(userId) {
  if (!userId) return;

  for (const section of ["connections", "moments"]) {
    try {
      if (Platform.OS === "web") {
        window.localStorage.removeItem(
          getCacheKey(userId, section)
        );
      } else {
        const path = getFilePath(userId, section);
        if (path) {
          await FileSystem.deleteAsync(path, { idempotent: true });
        }
      }
    } catch (error) {
      console.log("[HomeCache] Clear failed:", error?.message);
    }
  }
}
