export const PERIODS = [
  { key: "hour", label: "Last Hour" },
  { key: "24_hours", label: "Last 24 Hours" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "6_months", label: "6 Months" },
  { key: "total", label: "Total" },
];

export const METRICS = [
  { key: "views", label: "Views", icon: "eye-outline" },
  { key: "likes", label: "Likes", icon: "heart-outline" },
  { key: "comments", label: "Comments", icon: "chatbubble-outline" },
  { key: "interested", label: "Interested", icon: "thumbs-up-outline" },
  { key: "not_interested", label: "Not Interested", icon: "thumbs-down-outline" },
];

export const COLORS = {
  bg: "#05070b",
  card: "#0c121c",
  border: "#172335",
  blue: "#247cff",
  white: "#ffffff",
  muted: "#8492a6",
  activeBg: "#142b4b",
};

export const EMPTY = {
  summary: {
    total_watch_time_seconds: 0,
    views: 0,
    likes: 0,
    comments: 0,
    interested: 0,
    not_interested: 0,
  },
  graph: { labels: [], values: [] },
};

export const PAD = { left: 40, right: 10, top: 12, bottom: 10 };

export const formatNumber = (v) => Number(v || 0).toLocaleString("en-IN");

// Short form so Y-axis labels never overflow
export function formatShort(v) {
  const short = (n) => Number(n.toFixed(1)).toString();
  if (v >= 1e7) return `${short(v / 1e7)}Cr`;
  if (v >= 1e5) return `${short(v / 1e5)}L`;
  if (v >= 1e3) return `${short(v / 1e3)}K`;
  return String(Math.round(v));
}

export function formatWatchTime(seconds) {
  const total = Math.floor(Number(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatLabel(value, period) {
  if (!value) return "";
  // iOS cannot reliably parse "YYYY-MM-DD HH:mm:ss", so add the "T"
  const safe = typeof value === "string" ? value.replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T") : value;
  const date = new Date(safe);
  if (Number.isNaN(date.getTime())) return String(value);

  if (period === "hour") {
    return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }
  if (period === "24_hours") {
    return date.toLocaleTimeString("en-IN", { hour: "2-digit" });
  }
  if (period === "6_months" || period === "total") {
    return date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  }
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export const card = {
  backgroundColor: COLORS.card,
  borderWidth: 1,
  borderColor: COLORS.border,
};
