import { View, Text, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SheetShell, SheetHandle, REPORT_REASONS, MenuRow } from "./helpers";

// ============================================
// REEL MENU SHEET — shared by 3-dot and long-press
// ============================================
export const ReelMenuSheet = ({
  visible,
  sheet,
  setSheet,
  onClose,
  interested,
  notInterested,
  report,
  remove,
  download,
  openUser,
  user,
}) => {
  const insets = useSafeAreaInsets();
  const reel = sheet?.reel;
  const ownerId = reel?.creator?.user_id ?? reel?.user_id ?? reel?.user?.user_id;
  const currentUserId = user?.user_id ?? user?.id;
  const isOwner =
    ownerId !== null &&
    ownerId !== undefined &&
    currentUserId !== null &&
    currentUserId !== undefined &&
    String(ownerId).trim() === String(currentUserId).trim();
  const creatorId = ownerId;

  const runAndClose = (action) => {
    onClose?.();
    action?.(reel);
  };

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      backdropClassName="bg-black/30"
      panelClassName="bg-[#161A1E] px-4 sm:px-5 max-h-[85%] border-0 rounded-t-[24px] sm:rounded-t-[28px]"
    >
      <View style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <SheetHandle />

        {sheet?.type === "report" ? (
          <>
            <View className="flex-row items-center pt-3 pb-2">
              <Pressable
                onPress={() => setSheet({ type: "menu", reel: sheet.reel })}
                hitSlop={10}
                className="mr-3 active:opacity-60"
              >
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </Pressable>
              <Text className="flex-1 text-white text-[16px] sm:text-[17px] font-bold">
                Why are you reporting this?
              </Text>
            </View>
            <Text className="text-[#b8b8b8] text-[12px] mb-2">Your report is anonymous.</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {REPORT_REASONS.map((reason) => (
                <MenuRow
                  key={reason}
                  icon="flag-outline"
                  label={reason}
                  chevron
                  onPress={() => report?.(sheet.reel, reason)}
                />
              ))}
            </ScrollView>
          </>
        ) : (
          <View className="pt-1">
            {typeof download === "function" && !reel?.disable_download && (
              <MenuRow
                icon="download-outline"
                label="Download"
                onPress={() => runAndClose(download)}
              />
            )}

            {typeof openUser === "function" && !!creatorId && (
              <MenuRow
                icon="person-outline"
                label="Visit profile"
                onPress={() => {
                  onClose?.();
                  openUser(creatorId, reel);
                }}
              />
            )}

            {typeof interested === "function" && (
              <MenuRow
                icon="thumbs-up-outline"
                label="Interested"
                onPress={() => runAndClose(interested)}
              />
            )}

            {typeof notInterested === "function" && (
              <MenuRow
                icon="eye-off-outline"
                label="Not interested"
                onPress={() => runAndClose(notInterested)}
              />
            )}

            {!isOwner && typeof report === "function" && (
              <MenuRow
                icon="flag-outline"
                label="Report"
                danger
                onPress={() => setSheet({ type: "report", reel })}
              />
            )}

            {isOwner && typeof remove === "function" && (
              <MenuRow
                icon="trash-outline"
                label="Delete reel"
                danger
                onPress={() => runAndClose(remove)}
              />
            )}
          </View>
        )}
      </View>
    </SheetShell>
  );
};
