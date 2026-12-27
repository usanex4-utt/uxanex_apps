import { View, Text, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isMine, SheetShell, SheetHandle, REPORT_REASONS, MenuRow } from "./helpers";

// ============================================
// REEL MENU SHEET
// ============================================
export const ReelMenuSheet = ({
  visible,
  sheet,
  setSheet,
  onClose,
  notInterested,
  report,
  remove,
  download,
  user,
}) => {
  const insets = useSafeAreaInsets();
  const reel = sheet?.reel;

  const isOwner = isMine(reel, user);

  const canDownload = typeof download === "function" && !reel?.disable_download;
  const canReport = typeof report === "function";
  const canRemove = typeof remove === "function";
  const canNotInterested = typeof notInterested === "function";

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      panelClassName="bg-[#0b1220] px-4 sm:px-5 max-h-[85%]"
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

            <Text className="text-[#9aa7bb] text-[12px] mb-2">Your report is anonymous.</Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {REPORT_REASONS.map((r) => (
                <MenuRow
                  key={r}
                  icon="flag-outline"
                  label={r}
                  chevron
                  onPress={() => report?.(sheet.reel, r)}
                />
              ))}
            </ScrollView>
          </>
        ) : (
          <>
            <View className="pt-2">
              {canDownload && (
                <MenuRow
                  icon="download-outline"
                  label="Download"
                  onPress={() => {
                    onClose?.();
                    download(reel);
                  }}
                />
              )}

              {/* OWNER: DELETE REEL */}
              {isOwner ? (
                canRemove && (
                  <MenuRow
                    icon="trash-outline"
                    label="Delete reel"
                    danger
                    onPress={() => {
                      onClose?.();
                      remove(reel);
                    }}
                  />
                )
              ) : (
                <>
                  {canNotInterested && (
                    <MenuRow
                      icon="eye-off-outline"
                      label="Not interested"
                      onPress={() => {
                        onClose?.();
                        notInterested(reel);
                      }}
                    />
                  )}

                  {canReport && (
                    <MenuRow
                      icon="flag-outline"
                      label="Report"
                      danger
                      onPress={() => setSheet({ type: "report", reel })}
                    />
                  )}
                </>
              )}
            </View>

            <Pressable
              onPress={onClose}
              className="h-12 mt-3 rounded-2xl bg-white/8 items-center justify-center active:opacity-70"
            >
              <Text className="text-white text-[15px] font-semibold">Cancel</Text>
            </Pressable>
          </>
        )}
      </View>
    </SheetShell>
  );
};
