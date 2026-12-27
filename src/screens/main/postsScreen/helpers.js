import { View, Text, Pressable, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../../api/client";

export const MAX_WIDTH = 600;

export const REPORT_REASONS = [
  "Spam",
  "Nudity or sexual content",
  "Violence",
  "Hate or harassment",
  "False information",
  "Other",
];

export const getPosts = (res) => {
  if (Array.isArray(res)) return res;
  return (
    [res?.posts, res?.items, res?.results, res?.feed, res?.data?.posts, res?.data].find(
      Array.isArray,
    ) || []
  );
};

export const normalizeUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return "";
  const url = value.trim();
  if (/^(data|file|content):/i.test(url)) return url;
  if (url.startsWith("//")) return `https:${url}`.replace(/ /g, "%20");
  if (/^https?:\/\//i.test(url)) return url.replace(/ /g, "%20");
  const path = url.replace(/\\/g, "/");
  try {
    return absUrl(path).replace(/ /g, "%20");
  } catch {
    return path;
  }
};

export const pickUrl = (item) =>
  typeof item === "string"
    ? item
    : item?.url ||
      item?.ufsUrl ||
      item?.ufs_url ||
      item?.media_url ||
      item?.file_url ||
      item?.image_url ||
      item?.src;

export const getMedia = (post) => {
  const source = post?.media ?? post?.images ?? post?.attachments ?? [];
  let items = (Array.isArray(source) ? source : [])
    .map((item) => {
      const type = String(item?.type || item?.media_type || "").toLowerCase();
      const mime = String(item?.mimeType || item?.mime_type || "").toLowerCase();
      return {
        url: normalizeUrl(pickUrl(item)),
        type: type === "video" || mime.startsWith("video/") ? "video" : "image",
      };
    })
    .filter((item) => item.url);

  if (!items.length) {
    const url = normalizeUrl(post?.media_url || post?.image_url || post?.image || post?.url);
    const isVideo = String(post?.media_type || "").toLowerCase() === "video";
    if (url) items = [{ url, type: isVideo ? "video" : "image" }];
  }

  const seen = new Set();
  return items.filter((item) => !seen.has(item.url) && seen.add(item.url));
};

export const getAuthor = (post) => {
  const nested = post?.user || post?.author || post?.owner || post?.creator || {};
  return {
    ...nested,
    id: nested.id ?? post?.user_id,
    user_id: nested.user_id ?? post?.author_user_id ?? post?.user_id,
    username: nested.username || nested.user_name || post?.username,
    name: nested.name || post?.name,
    profile_photo: nested.profile_photo || post?.profile_photo,
    is_following: nested.is_following ?? post?.is_following,
    has_status:
      nested.has_status ??
      nested.has_story ??
      nested.has_active_moment ??
      post?.has_status ??
      post?.has_story ??
      post?.has_active_moment ??
      false,
  };
};

export const getPostId = (post) => post?.id ?? post?.post_id ?? post?.uuid;

export const isLiked = (post) =>
  Boolean(post?.is_liked ?? post?.liked_by_me ?? post?.has_liked ?? false);

export const isSaved = (post) => Boolean(post?.is_saved ?? false);

export const isReposted = (post) => Boolean(post?.is_reposted ?? false);

export const getLikes = (post) =>
  Number(post?.likes_count ?? post?.like_count ?? post?.total_likes ?? 0);

export const formatCount = (value) => Number(value ?? 0).toLocaleString("en-IN");

export const timeAgo = (value) => {
  const hasTimezone =
    typeof value === "string" &&
    (value.toUpperCase().endsWith("Z") ||
      value.slice(10).includes("+") ||
      value.slice(10).includes("-"));
  const normalized = typeof value === "string" && !hasTimezone ? `${value}Z` : value;
  const timestamp = normalized ? new Date(normalized).getTime() : NaN;
  if (!Number.isFinite(timestamp)) return "";
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} ${weeks === 1 ? "week" : "weeks"} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;
  const years = Math.floor(days / 365);
  return `${years} ${years === 1 ? "year" : "years"} ago`;
};

export function BottomSheet({ visible, onClose, children }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 justify-end"
        style={{ backgroundColor: "rgba(0,0,0,0.48)" }}
        onPress={onClose}
      >
        <Pressable
          onPress={() => {}}
          className="w-full self-center rounded-t-[26px] px-5 pt-3 pb-7"
          style={{
            maxWidth: MAX_WIDTH,
            backgroundColor: "rgba(26,26,26,0.97)",
            borderTopWidth: 1,
            borderColor: "rgba(255,255,255,0.10)",
          }}
        >
          <View className="self-center w-10 h-1 rounded-full bg-white/30 mb-4" />
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function SheetRow({ icon, label, onPress, color = "#FFFFFF" }) {
  return (
    <Pressable onPress={onPress} className="h-[52px] flex-row items-center">
      <Ionicons name={icon} size={21} color={color} />
      <Text className="text-[15px] font-semibold ml-3" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}
