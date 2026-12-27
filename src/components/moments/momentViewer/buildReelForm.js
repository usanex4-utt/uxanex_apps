import { Platform } from "react-native";

export async function buildReelForm({ sourceUrl, localUri, current }) {
  const form = new FormData();
  const filename = "utanexa-moment-reel.mp4";
  if (Platform.OS === "web") {
    const response = await fetch(sourceUrl);
    if (!response.ok) throw new Error("Could not load Moment video.");
    const blob = await response.blob();
    form.append("video", new File([blob], filename, { type: blob.type || "video/mp4" }), filename);
  } else {
    if (!localUri) throw new Error("Could not prepare Moment video.");
    form.append("video", { uri: localUri, name: filename, type: "video/mp4" });
  }
  if (String(current.caption || "").trim()) form.append("caption", String(current.caption).trim());
  form.append("category", "reels");
  form.append("moment_id", String(current.id));
  return form;
}
