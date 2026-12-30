import { View, Text, Modal, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

// ============================================
// USER ID NORMALIZATION
// ============================================
export const normalizeId = (id) => {
  if (id === null || id === undefined) return null;
  return String(id).trim();
};

export const getCurrentUserId = (user) => normalizeId(user?.user_id ?? user?.id);

export const getAuthorId = (item) =>
  normalizeId(item?.user_id ?? item?.user?.user_id ?? item?.user?.id);

export const isMine = (item, user) => {
  const currentUserId = getCurrentUserId(user);
  const authorId = getAuthorId(item);

  return currentUserId !== null && authorId !== null && currentUserId === authorId;
};

// ============================================
// CONSTANTS
// ============================================
export const REPORT_REASONS = [
  "Spam",
  "Nudity",
  "Violence",
  "Hate or harassment",
  "False information",
  "Other",
];

// ============================================
// HELPERS
// ============================================
export const timeAgo = (value) => {
  const t = new Date(value).getTime();
  if (!Number.isFinite(t)) return "";

  const mins = Math.max(0, Math.floor((Date.now() - t) / 60000));

  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;

  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;

  return `${Math.floor(hrs / 24)}d`;
};

// ============================================
// SHEET SHELL
// Backdrop + bottom-anchored panel. On wide screens the panel is capped
// and centered so sheets never stretch across a tablet / browser.
// ============================================
export const SHEET_MAX_W = "w-full max-w-[560px] self-center";

export const SheetShell = ({ visible, onClose, panelClassName = "", backdropClassName = "bg-black/60", children }) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    onRequestClose={onClose}
    statusBarTranslucent
    supportedOrientations={[
      "portrait",
      "portrait-upside-down",
      "landscape",
      "landscape-left",
      "landscape-right",
    ]}
  >
    <Pressable className={`flex-1 ${backdropClassName} justify-end`} onPress={onClose}>
      <Pressable
        className={`${SHEET_MAX_W} border-t border-white/10 rounded-t-[24px] sm:rounded-t-[28px] ${panelClassName}`}
        onPress={() => {}}
      >
        {children}
      </Pressable>
    </Pressable>
  </Modal>
);

// ============================================
// SHEET HANDLE
// ============================================
export const SheetHandle = () => (
  <View className="items-center pt-2.5 pb-1">
    <View className="w-10 h-1 rounded-full bg-white/20" />
  </View>
);

// ============================================
// MENU ROW
// ============================================
export const MenuRow = ({ icon, label, onPress, danger, chevron }) => {
  const isDelete = icon === "trash-outline";

  return (
    <Pressable onPress={onPress} className="flex-row items-center h-14 active:opacity-60">
      <View
        className={`w-9 h-9 rounded-xl items-center justify-center ${
          isDelete ? "" : danger ? "bg-red-500/15" : "bg-white/8"
        }`}
      >
        <Ionicons
          name={icon}
          size={18}
          color={isDelete ? "#ffffff" : danger ? "#ff6b6b" : "#dbe4f3"}
        />
      </View>

      <Text
        numberOfLines={1}
        className={`flex-1 ml-3 text-[14px] sm:text-[15px] font-medium ${
          isDelete ? "text-white" : danger ? "text-danger" : "text-ink"
        }`}
      >
        {label}
      </Text>

      {chevron && <Ionicons name="chevron-forward" size={16} color="#5d6a80" />}
    </Pressable>
  );
};

// ============================================
// YOUR REEL OPTION ROW
// ============================================
export const YourReelOptionRow = ({
  icon,
  label,
  onPress,
  danger = false,
  value,
  toggle = false,
}) => (
  <Pressable onPress={onPress} className="flex-row items-center h-11">
    <View className="w-8 items-center justify-center">
      <Ionicons name={icon} size={19} color={danger ? "#ff626b" : "#cbd5e1"} />
    </View>

    <Text
      numberOfLines={1}
      className={`flex-1 ml-3 text-[13px] font-medium ${danger ? "text-[#ff626b]" : "text-white"}`}
    >
      {label}
    </Text>

    {toggle ? (
      <View
        className={`w-10 h-[22px] rounded-full justify-center px-[3px] ${
          value ? "bg-[#247cff]" : "bg-white/20"
        }`}
      >
        <View className={`w-4 h-4 rounded-full bg-white ${value ? "self-end" : "self-start"}`} />
      </View>
    ) : (
      <Ionicons name="chevron-forward" size={15} color="#64748b" />
    )}
  </Pressable>
);
