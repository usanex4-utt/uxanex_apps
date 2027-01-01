// =====================================================
// FILTER CONFIGURATION
// =====================================================
export const FILTERS = [
  { key: "all", label: "All Connected", chip: "All", icon: "people-outline" },
  { key: "family", label: "Family", chip: "Family", icon: "heart-outline" },
  { key: "friend", label: "Friends", chip: "Friends", icon: "person-outline" },
  { key: "unread", label: "Unread", chip: "Unread", icon: "mail-unread-outline" },
  { key: "archived", label: "Archived", chip: "Archived", icon: "archive-outline" },
];

export const CATEGORY_OPTIONS = [
  ["friend", "Friend", "person-outline"],
  ["family", "Family", "heart-outline"],
  [null, "All", "people-outline"],
];

// Moment types shown in the "Create Moment" sheet
export const MOMENT_OPTIONS = [
  {
    type: "text",
    icon: "text-outline",
    label: "Text",
    subtitle: "Your thoughts",
    color: "#A78BFA",
    bg: "#30264A",
  },
  {
    type: "image",
    icon: "image-outline",
    label: "Photo",
    subtitle: "Capture life",
    color: "#F472B6",
    bg: "#48283F",
  },
  {
    type: "video",
    icon: "videocam-outline",
    label: "Video",
    subtitle: "Moving stories",
    color: "#60A5FA",
    bg: "#243A55",
  },
  {
    type: "gif",
    icon: "film-outline",
    label: "GIF",
    subtitle: "Express yourself",
    color: "#34D399",
    bg: "#20483F",
  },
  {
    type: "countdown",
    icon: "timer-outline",
    label: "Countdown",
    subtitle: "Something exciting",
    color: "#FBBF24",
    bg: "#493D24",
  },
  {
    type: "emoji_slider",
    icon: "happy-outline",
    label: "Emoji",
    subtitle: "Show your mood",
    color: "#FB923C",
    bg: "#493126",
  },
];

export const PAGE_FETCH_THRESHOLD = 0.5;

export const MAX_LETTERS = 12;

// 12 letters se lamba ho to ".." lagao
export const shortName = (value, max = MAX_LETTERS) => {
  const clean = String(value ?? "").trim();
  const letters = Array.from(clean);
  if (letters.length <= max) return clean;
  return `${letters.slice(0, max).join("").trimEnd()}..`;
};

// Fast, no-bounce spring used everywhere for camera open/close
export const FAST_SPRING = {
  useNativeDriver: true,
  damping: 26,
  stiffness: 320,
  mass: 0.7,
  overshootClamping: true,
};
