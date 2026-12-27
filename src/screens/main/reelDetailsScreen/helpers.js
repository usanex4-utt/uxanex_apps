export const CPP_API = "https://utanexa-cpp-api-204j.onrender.com";

export const ACTIONS = [
  ["likes", "Like", "heart-outline"],
  ["comments", "Comments", "chatbubble-outline"],
  ["repost", "Reposts", "repeat-outline"],
  ["save", "Saved", "bookmark-outline"],
  ["share", "Shares", "share-social-outline"],
];

export const RANGES = [
  ["all", "Since upload"],
  ["7", "7 days"],
  ["30", "30 days"],
  ["90", "90 days"],
];

export function formatVideoTime(ms = 0) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes + ":" + String(seconds).padStart(2, "0");
}
