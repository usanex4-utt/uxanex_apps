import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Modal,
  Alert,
} from "react-native";
import { Video, ResizeMode } from "expo-av";
import { BlurView } from "expo-blur";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { formatVideoTime } from "./helpers";
import { styles } from "./styles";
import { renderPostCard } from "./renderPostCard";

export function renderSafe({
  navigation,
  setShowMenu,
  showMenu,
  showBoostPopup,
  setShowBoostPopup,
  reelMenuItems,
  downloading,
  handleReelMenuAction,
  showDeleteConfirm,
  deletingReel,
  setShowDeleteConfirm,
  setDeletingReel,
  postId,
  scrollRef,
  videoUri,
  setShowVideo,
  setVideoPlaying,
  imageUri,
  caption,
  post,
  openViewsGraph,
  totalViews,
  setShowComments,
  setMetric,
  metric,
  showComments,
  countFor,
  commentsLoading,
  comments,
  performanceRef,
  setRange,
  range,
  loading,
  error,
  analytics,
  showVideo,
  videoRef,
  videoFit,
  videoPlaying,
  videoLoop,
  videoMuted,
  videoRate,
  setVideoPosition,
  setVideoDuration,
  setVideoMuted,
  videoPosition,
  videoDuration,
  setVideoMenuOpen,
}) {
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.headerSide}>
          <Ionicons name="arrow-back" size={23} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Reel Details</Text>
        <Pressable onPress={() => setShowMenu(true)} hitSlop={14} style={styles.headerSide}>
          <View style={styles.menuLines}>
            <View style={styles.menuLineLong} />
            <View style={styles.menuLineMedium} />
            <View style={styles.menuLineShort} />
          </View>
        </Pressable>
      </View>

      <Modal
        visible={showBoostPopup}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowBoostPopup(false)}
      >
        <View style={styles.boostPopupRoot}>
          <Pressable
            style={styles.boostPopupBackdrop}
            onPress={() => setShowBoostPopup(false)}
          />
          <View style={styles.boostPopupCard}>
            <View style={styles.boostPopupCloseRow}>
              <Pressable
                onPress={() => setShowBoostPopup(false)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close Reel Boost"
              >
                <Ionicons name="close" size={20} color="#ddd" />
              </Pressable>
            </View>
            <View style={styles.boostPopupHero}>
              <View style={styles.boostPopupIcon}>
                <Ionicons name="rocket" size={29} color="#d9b7ff" />
              </View>
              <Text style={styles.boostPopupTitle}>Reel Boost</Text>
              <Text style={styles.boostPopupSubtitle}>
                Give your Reel the spotlight it deserves.
              </Text>
            </View>
            <View style={styles.boostPopupHint}>
              <Ionicons name="sparkles" size={17} color="#d8b7ff" />
              <Text style={styles.boostPopupHintText}>
                Reach beyond your audience
              </Text>
            </View>
            <Pressable
              style={styles.boostPopupButton}
              onPress={() => setShowBoostPopup(false)}
              accessibilityRole="button"
            >
              <Ionicons name="flash" size={17} color="#fff" />
              <Text style={styles.boostPopupButtonText}>Boost Now</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowMenu(false)}
      >
        <View style={styles.menuModalRoot}>
          <Pressable style={styles.menuBackdrop} onPress={() => setShowMenu(false)} />
          <View style={styles.menuPanel}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {reelMenuItems.map(([icon, label]) => (
                <Pressable
                  key={label}
                  style={styles.menuOption}
                  disabled={downloading && label === "Download Reel"}
                  onPress={() => handleReelMenuAction(label)}
                >
                  <Ionicons
                    name={icon}
                    size={23}
                    color={label === "Delete Reel" ? "#ef6666" : "#eee"}
                  />
                  <Text
                    style={[
                      styles.menuOptionText,
                      label === "Delete Reel" && styles.deleteOptionText,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showDeleteConfirm}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => !deletingReel && setShowDeleteConfirm(false)}
      >
        <View style={styles.deleteConfirmRoot}>
          <Pressable
            style={styles.deleteConfirmBackdrop}
            disabled={deletingReel}
            onPress={() => setShowDeleteConfirm(false)}
          />
          <View style={styles.deleteConfirmCard}>
            <Text style={styles.deleteConfirmTitle}>Delete this Reel?</Text>
            <Text style={styles.deleteConfirmMessage}>
              Are you sure you want to permanently delete this Reel? This action cannot be undone.
            </Text>
            <View style={styles.deleteConfirmActions}>
              <Pressable
                disabled={deletingReel}
                style={styles.deleteCancelButton}
                onPress={() => setShowDeleteConfirm(false)}
              >
                <Text style={styles.deleteCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={deletingReel}
                style={styles.deleteConfirmButton}
                onPress={async () => {
                  if (deletingReel) return;
                  setDeletingReel(true);
                  try {
                    await api(EP.reelDelete(postId), { method: "DELETE" });
                    setShowDeleteConfirm(false);
                    navigation.goBack();
                  } catch (error) {
                    Alert.alert("Delete failed", error?.message || "Please try again.");
                  } finally {
                    setDeletingReel(false);
                  }
                }}
              >
                {deletingReel ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.deleteConfirmButtonText}>Delete</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.page}>
        {renderPostCard({
          videoUri,
          setShowVideo,
          setVideoPlaying,
          imageUri,
          caption,
          post,
          openViewsGraph,
          totalViews,
          setShowComments,
          setMetric,
          metric,
          showComments,
          countFor,
          commentsLoading,
          comments,
          performanceRef,
          setRange,
          range,
          loading,
          error,
          analytics,
        })}
      </ScrollView>

      {showVideo && (
        <View style={styles.videoOverlay}>
          <BlurView intensity={85} tint="dark" style={StyleSheet.absoluteFillObject} />
          <View style={styles.videoPlayer}>
            <Video
              ref={videoRef}
              source={{ uri: videoUri }}
              style={StyleSheet.absoluteFillObject}
              resizeMode={videoFit ? ResizeMode.CONTAIN : ResizeMode.COVER}
              useNativeControls={false}
              shouldPlay={videoPlaying}
              isLooping={videoLoop}
              isMuted={videoMuted}
              rate={videoRate}
              onPlaybackStatusUpdate={(status) => {
                if (status.isLoaded) {
                  setVideoPosition(status.positionMillis || 0);
                  setVideoDuration(status.durationMillis || 0);
                  if (status.didJustFinish && !videoLoop) setVideoPlaying(false);
                }
              }}
            />
            <Pressable
              style={styles.videoTapSurface}
              onPress={async () => {
                const next = !videoPlaying;
                setVideoPlaying(next);
                if (next) await videoRef.current?.playAsync();
                else await videoRef.current?.pauseAsync();
              }}
            />
            <View style={styles.playerTopControls}>
              <Pressable
                style={styles.playerIconButton}
                onPress={() => setVideoMuted((value) => !value)}
              >
                <Ionicons
                  name={videoMuted ? "volume-mute" : "volume-high"}
                  size={22}
                  color="#fff"
                />
              </Pressable>
            </View>
            <View style={styles.playerBottomControls}>
              <View style={styles.videoTimeRow}>
                <Text style={styles.videoTime}>{formatVideoTime(videoPosition)}</Text>
                <Text style={styles.videoTime}>{formatVideoTime(videoDuration)}</Text>
              </View>
            </View>
          </View>
          <Pressable
            style={styles.videoDismiss}
            onPress={() => {
              videoRef.current?.pauseAsync();
              setVideoPlaying(false);
              setVideoMenuOpen(false);
              setShowVideo(false);
            }}
          >
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}
