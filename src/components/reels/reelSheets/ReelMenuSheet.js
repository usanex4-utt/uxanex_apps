import { View, Text, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SheetShell, SheetHandle, REPORT_REASONS, MenuRow } from "./helpers";

const Card = ({ children }) => (
  <View className="rounded-2xl bg-white/[0.05] border border-white/[0.07] px-3 mb-2.5">
    {children}
  </View>
);

const OptionRow = ({ icon, label, onPress, danger = false, children }) => (
  <Pressable onPress={onPress} className="flex-row items-center h-12 active:opacity-60">
    <View
      className={`w-8 h-8 rounded-full items-center justify-center ${danger ? "bg-[#F06464]/15" : "bg-white/[0.08]"}`}
    >
      <Ionicons name={icon} size={17} color={danger ? "#F06464" : "#E6E9EF"} />
    </View>
    <Text
      numberOfLines={1}
      className={`flex-1 ml-3 text-[14.5px] font-medium ${danger ? "text-[#F06464]" : "text-white"}`}
    >
      {label}
    </Text>
    {children}
  </Pressable>
);

const Toggle = ({ on }) => (
  <View className={`w-10 h-[22px] rounded-full justify-center px-[3px] ${on ? "bg-[#247DFE]" : "bg-white/20"}`}>
    <View className={`w-4 h-4 rounded-full bg-white ${on ? "self-end" : "self-start"}`} />
  </View>
);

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
  playbackSpeed = 1,
  setPlaybackSpeed,
  autoScroll = false,
  setAutoScroll,
  captionsEnabled = false,
  setCaptionsEnabled,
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
      panelClassName="bg-[#161A1E] px-3 sm:px-4 max-h-[90%] border-0 rounded-t-[24px] sm:rounded-t-[28px]"
    >
      <SheetHandle />
      <View className="shrink mt-1" style={{ paddingBottom: Math.max(insets.bottom, 10) }}>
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
          <ScrollView showsVerticalScrollIndicator={false} className="grow-0">
            <Card>
              <OptionRow icon="expand-outline" label="View Fullscreen" onPress={onClose} />
              {typeof download === "function" && !reel?.disable_download && (
                <OptionRow icon="download-outline" label="Download" onPress={() => runAndClose(download)} />
              )}
              {typeof openUser === "function" && !!creatorId && (
                <OptionRow
                  icon="person-outline"
                  label="Visit Profile"
                  onPress={() => {
                    onClose?.();
                    openUser(creatorId, reel);
                  }}
                />
              )}
            </Card>

            <Card>
              {typeof interested === "function" && (
                <OptionRow icon="heart-outline" label="Interested" onPress={() => runAndClose(interested)} />
              )}
              {typeof notInterested === "function" && (
                <OptionRow icon="heart-dislike-outline" label="Not Interested" onPress={() => runAndClose(notInterested)} />
              )}
              {!isOwner && typeof report === "function" && (
                <OptionRow icon="flag-outline" label="Report" danger onPress={() => setSheet({ type: "report", reel })} />
              )}
              {isOwner && typeof remove === "function" && (
                <OptionRow icon="trash-outline" label="Delete Reel" danger onPress={() => runAndClose(remove)} />
              )}
            </Card>

            <Card>
              <View className="flex-row items-center h-14">
                <View className="w-8 h-8 rounded-full bg-white/[0.08] items-center justify-center">
                  <Ionicons name="speedometer-outline" size={17} color="#E6E9EF" />
                </View>
                <Text className="flex-1 ml-3 text-[14.5px] font-medium text-white">Speed</Text>
                <View className="flex-row rounded-full bg-black/40 p-1">
                  {[0.5, 1, 1.5, 2].map((rate) => (
                    <Pressable
                      key={rate}
                      onPress={() => setPlaybackSpeed?.(rate)}
                      className={`h-7 w-11 rounded-full items-center justify-center ${playbackSpeed === rate ? "bg-white" : ""}`}
                    >
                      <Text
                        className={`text-[12px] font-semibold ${playbackSpeed === rate ? "text-[#111318]" : "text-white/70"}`}
                      >
                        {rate === 0.5 ? ".5x" : `${rate}x`}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <OptionRow icon="swap-vertical-outline" label="Auto Scroll" onPress={() => setAutoScroll?.(!autoScroll)}>
                <Toggle on={autoScroll} />
              </OptionRow>
              <OptionRow icon="text-outline" label="Closed Captions" onPress={() => setCaptionsEnabled?.(!captionsEnabled)}>
                <Toggle on={captionsEnabled} />
              </OptionRow>
            </Card>
          </ScrollView>
        )}
      </View>
    </SheetShell>
  );
};
