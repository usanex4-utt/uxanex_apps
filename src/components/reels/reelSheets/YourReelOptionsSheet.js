import React from "react";
import {
  View,
  Animated,
  Text,
  Modal,
  Pressable,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { YourReelOptionRow } from "./helpers";

// ============================================
// YOUR REEL OPTIONS SIDE PANEL
// ============================================
export const YourReelOptionsSheet = ({
  visible,
  reel,
  onClose,
  onEdit,
  onShare,
  onRepost,
  onSave,
  autoScroll,
  onToggleAutoScroll,
  onFullScreen,
  disableDownloads,
  onToggleDownloads,
  onDownload,
  isDownloading,
  hideCounts,
  onToggleHideCounts,
  onDelete,
}) => {
  const insets = useSafeAreaInsets();
  const slideX = React.useRef(new Animated.Value(420)).current;

  React.useEffect(() => {
    if (visible) {
      slideX.setValue(420);
      Animated.spring(slideX, {
        toValue: 0,
        useNativeDriver: true,
        damping: 24,
        stiffness: 220,
        mass: 0.8,
      }).start();
    } else {
      slideX.setValue(420);
    }
  }, [visible, slideX]);

  const copyReelLink = async () => {
    const link = reel?.share_url || reel?.url || reel?.video_url;
    if (!link) return;
    try {
      await Clipboard.setStringAsync(String(link));
      onClose?.();
    } catch (error) {
      console.warn("Unable to copy Reel link:", error);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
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
      <View className="flex-1 flex-row justify-end">
        <Pressable className="absolute inset-0 bg-black/35" onPress={onClose} />

        <Animated.View
          className="h-full w-[84%] max-w-[390px] border-l border-white/10 bg-[#101827]/90"
          style={{
            paddingTop: insets.top + 10,
            paddingBottom: Math.max(insets.bottom, 14),
            transform: [{ translateX: slideX }],
          }}
        >
          <Pressable onPress={() => {}} className="flex-1">
            <View className="flex-row items-center justify-between px-4 pb-4 border-b border-white/10">
              <View className="flex-row items-center flex-1">
                <View className="w-11 h-11 rounded-xl bg-white/10 items-center justify-center mr-3">
                  <Ionicons name="film-outline" size={23} color="#e5e7eb" />
                </View>
                <View className="flex-1">
                  <Text className="text-white text-[17px] font-bold">Reel Options</Text>
                  <Text className="text-white/55 text-[11px] mt-0.5">
                    Choose an action for this reel
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={12}
                className="w-9 h-9 rounded-full bg-white/10 items-center justify-center"
              >
                <Ionicons name="close" size={21} color="#e5e7eb" />
              </Pressable>
            </View>

            <ScrollView
              className="flex-1"
              showsVerticalScrollIndicator={false}
              contentContainerClassName="px-4 pt-2 pb-3"
            >
              <YourReelOptionRow icon="share-social-outline" label="Share" onPress={onShare} />
              <View className="h-px bg-white/10" />
              <YourReelOptionRow icon="repeat-outline" label="Repost" onPress={onRepost} />
              <View className="h-px bg-white/10" />
              <YourReelOptionRow icon="bookmark-outline" label="Save" onPress={onSave} />
              <View className="h-px bg-white/10" />
              <YourReelOptionRow icon="create-outline" label="Edit Reel" onPress={onEdit} />
              <View className="h-px bg-white/10" />
              <YourReelOptionRow
                icon="play-circle-outline"
                label="Auto Scroll"
                toggle
                value={autoScroll}
                onPress={onToggleAutoScroll}
              />
              <View className="h-px bg-white/10" />
              <YourReelOptionRow
                icon="scan-outline"
                label="View Full Screen"
                onPress={onFullScreen}
              />
              <View className="h-px bg-white/10" />
              <YourReelOptionRow
                icon="download-outline"
                label="Turn Off Downloading"
                toggle
                value={disableDownloads}
                onPress={onToggleDownloads}
              />
              {!reel?.disable_download && (
                <>
                  <View className="h-px bg-white/10" />
                  <Pressable
                    onPress={onDownload}
                    disabled={isDownloading}
                    className="flex-row items-center h-12 active:opacity-60"
                  >
                    <View className="w-8 items-center justify-center">
                      {isDownloading ? (
                        <ActivityIndicator size="small" color="#cbd5e1" />
                      ) : (
                        <Ionicons name="cloud-download-outline" size={20} color="#e5e7eb" />
                      )}
                    </View>
                    <Text className="flex-1 ml-3 text-[14px] font-semibold text-white">
                      {isDownloading ? "Downloading..." : "Download Reel"}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
                  </Pressable>
                </>
              )}
              <View className="h-px bg-white/10" />
              <YourReelOptionRow
                icon="eye-off-outline"
                label="Hide Count"
                toggle
                value={hideCounts}
                onPress={onToggleHideCounts}
              />
              <View className="h-px bg-white/10" />
              <YourReelOptionRow icon="link-outline" label="Copy Link" onPress={copyReelLink} />
            </ScrollView>

            <View className="px-4 pt-2 border-t border-white/10">
              <YourReelOptionRow
                icon="trash-outline"
                label="Delete Reel"
                danger
                onPress={onDelete}
              />
            </View>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
};
