import { View, Text, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SheetShell, REPORT_REASONS, MenuRow } from "./helpers";


const ReelOptionRow = ({ icon, label, onPress, danger = false }) => (
  <Pressable onPress={onPress} className="flex-row items-center h-[58px] active:opacity-60">
    <Ionicons name={icon} size={29} color={danger ? "#F06464" : "#F5F5F5"} />
    <Text className={danger ? "ml-4 text-[20px] font-normal text-[#F06464]" : "ml-4 text-[20px] font-normal text-white"}>{label}</Text>
  </Pressable>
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
      panelClassName="bg-[#161A1E] px-4 sm:px-5 max-h-[96%] border-0 rounded-t-[24px] sm:rounded-t-[28px]"
    >
      <View style={{ paddingBottom: Math.max(insets.bottom, 16) }}>


        {sheet?.type !== "report" && (
          <View className="flex-row items-center justify-between px-1 pt-3 pb-4">
            <Text className="text-white text-[25px] font-bold">Reel options</Text>
            <Pressable onPress={onClose} hitSlop={12}><Ionicons name="close" size={30} color="#F5F5F5" /></Pressable>
          </View>
        )}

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
          <View className="pt-1 px-1">
            <Pressable onPress={onClose} className="flex-row items-center h-[58px] active:opacity-60">
              <Ionicons name="expand-outline" size={28} color="#F5F5F5" />
              <Text className="ml-4 text-[20px] font-normal text-white">View Fullscreen</Text>
            </Pressable>
            {typeof download === "function" && !reel?.disable_download && <ReelOptionRow icon="download-outline" label="Download" onPress={() => runAndClose(download)} />}
            {typeof openUser === "function" && !!creatorId && <ReelOptionRow icon="person-outline" label="Visit Profile" onPress={() => { onClose?.(); openUser(creatorId, reel); }} />}
            {typeof interested === "function" && <ReelOptionRow icon="heart-outline" label="Interested" onPress={() => runAndClose(interested)} />}
            {typeof notInterested === "function" && <ReelOptionRow icon="heart-dislike-outline" label="Not Interested" onPress={() => runAndClose(notInterested)} />}
            {!isOwner && typeof report === "function" && <ReelOptionRow icon="flag-outline" label="Report" onPress={() => setSheet({ type: "report", reel })} />}
            {isOwner && typeof remove === "function" && <ReelOptionRow icon="trash-outline" label="Delete Reel" danger onPress={() => runAndClose(remove)} />}
            <View className="flex-row items-center h-[64px] mt-4">
              <Ionicons name="speedometer-outline" size={27} color="#F5F5F5" />
              <Text className="ml-3 text-[20px] font-normal text-white">Speed</Text>
              <View className="flex-1" />
              {[0.5, 1, 1.5, 2].map((rate) => (
                <Pressable key={rate} onPress={() => setPlaybackSpeed?.(rate)} className={`h-[46px] min-w-[48px] px-2 rounded-xl items-center justify-center ml-1.5 ${playbackSpeed === rate ? "bg-white" : "bg-[#292E34]"}`}>
                  <Text className={`text-[18px] font-semibold ${playbackSpeed === rate ? "text-[#111318]" : "text-white"}`}>{rate === 0.5 ? ".5x" : `${rate}x`}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => setAutoScroll?.(!autoScroll)} className="flex-row items-center h-[58px] active:opacity-60">
              <Ionicons name="swap-vertical-outline" size={27} color="#F5F5F5" />
              <Text className="ml-4 text-[20px] font-normal text-white">Auto Scroll</Text>
              <View className="flex-1" />
              <Text className="text-[19px] text-[#A8ADB5]">{autoScroll ? "On" : "Off"}</Text>
            </Pressable>
            <Pressable onPress={() => setCaptionsEnabled?.(!captionsEnabled)} className="flex-row items-center h-[58px] active:opacity-60">
              <Ionicons name="closed-captioning-outline" size={27} color="#F5F5F5" />
              <Text className="ml-4 text-[20px] font-normal text-white">Closed Captions</Text>
              <View className="flex-1" />
              <Text className="text-[19px] text-[#A8ADB5]">{captionsEnabled ? "On" : "Off"}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </SheetShell>
  );
};
