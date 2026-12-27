import { View, Text, Pressable, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { ReelCommentsSheet, YourReelOptionsSheet } from "../../../components/reels/ReelSheets";
import { ProfileReelItem } from "./ProfileReelItem";

export function renderViewerChrome({
  listRef,
  reels,
  activeIndex,
  height,
  profileUser,
  muted,
  paused,
  liked,
  saved,
  togglePause,
  toggleLike,
  openComments,
  handleRepost,
  handleShare,
  toggleSave,
  openMore,
  videoRefs,
  isOwner,
  reelPreferences,
  fullScreen,
  autoScroll,
  handleVideoEnd,
  onViewableItemsChanged,
  viewabilityConfig,
  setFullScreen,
  navigation,
  toggleMute,
  sheet,
  setSheet,
  comments,
  cLoading,
  draft,
  setDraft,
  sendComment,
  likeComment,
  deleteComment,
  setReplyTo,
  replyTo,
  deleteCurrentReel,
  setAutoScroll,
  updateReelPreference,
  handleDownload,
  downloadingId,
  updateReelDownloadPreference,
}) {
  return (
    <View className="flex-1 bg-black">
      <FlatList
        ref={listRef}
        data={reels}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item, index }) => (
          <ProfileReelItem
            item={item}
            active={index === activeIndex}
            near={Math.abs(index - activeIndex) <= 1}
            height={height}
            profileUser={profileUser}
            muted={muted}
            paused={paused}
            liked={!!liked[String(item.id)]}
            saved={!!saved[String(item.id)]}
            onVideoTap={togglePause}
            onLike={() => toggleLike(item)}
            onComment={() => openComments(item)}
            onRepost={() => handleRepost(item)}
            onShare={() => handleShare(item)}
            onSave={() => toggleSave(item)}
            onMore={() => openMore(item)}
            videoRef={(ref) => {
              const id = String(item.id);

              if (ref) {
                videoRefs.current[id] = ref;
              } else {
                delete videoRefs.current[id];
              }
            }}
            hideCounts={
              !!(item?.creator?.hide_reel_counts ?? (isOwner && reelPreferences.hide_reel_counts))
            }
            fullScreen={fullScreen}
            autoScroll={autoScroll}
            onVideoEnd={handleVideoEnd}
          />
        )}
        pagingEnabled
        snapToInterval={height}
        snapToAlignment="start"
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        initialScrollIndex={activeIndex}
        getItemLayout={(_, index) => ({
          length: height,
          offset: height * index,
          index,
        })}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        removeClippedSubviews
        windowSize={5}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
      />

      {/* Header */}
      <SafeAreaView
        style={{
          pointerEvents: "box-none",
        }}
        className="absolute top-0 left-0 right-0"
      >
        <View className="h-14 flex-row items-center justify-between px-4">
          <Pressable
            onPress={() => {
              if (fullScreen) {
                setFullScreen(false);
                return;
              }

              navigation.goBack();
            }}
            className="w-10 h-10 items-center justify-center"
          >
            <Ionicons name="chevron-back" size={25} color="#fff" />
          </Pressable>

          {!fullScreen && <Text className="text-white font-bold text-[16px]">Your Reels</Text>}

          <Pressable onPress={toggleMute} className="w-10 h-10 items-center justify-center">
            <Ionicons name={muted ? "volume-mute" : "volume-high"} size={22} color="#fff" />
          </Pressable>
        </View>
      </SafeAreaView>

      {/* Comments sheet */}
      <ReelCommentsSheet
        visible={sheet?.type === "comments"}
        sheet={sheet}
        onClose={() => setSheet(null)}
        comments={comments}
        cLoading={cLoading}
        draft={draft}
        setDraft={setDraft}
        sendComment={sendComment}
        likeComment={likeComment}
        deleteComment={deleteComment}
        setReplyTo={setReplyTo}
        replyTo={replyTo}
        user={profileUser}
      />

      {/* Reel options sheet */}
      <YourReelOptionsSheet
        visible={sheet?.type === "your-reel-options"}
        reel={sheet?.reel}
        onClose={() => setSheet(null)}
        onDelete={() => {
          setSheet(null);
          deleteCurrentReel();
        }}
        onShare={() => {
          const reel = sheet?.reel;
          setSheet(null);
          handleShare(reel);
        }}
        onRepost={() => {
          const reel = sheet?.reel;
          setSheet(null);
          handleRepost(reel);
        }}
        onSave={() => {
          const reel = sheet?.reel;
          setSheet(null);
          toggleSave(reel);
        }}
        autoScroll={autoScroll}
        onToggleAutoScroll={() => setAutoScroll((prev) => !prev)}
        onFullScreen={() => {
          setSheet(null);
          setFullScreen(true);
        }}
        onEdit={() => {
          const reel = sheet?.reel;
          setSheet(null);

          navigation.navigate("MyReelEditor", {
            reel,
          });
        }}
        hideCounts={reelPreferences.hide_reel_counts}
        onToggleHideCounts={() =>
          updateReelPreference("hide_reel_counts", !reelPreferences.hide_reel_counts)
        }
        disableDownloads={!!sheet?.reel?.disable_download}
        onDownload={() => {
          handleDownload(sheet?.reel);
        }}
        isDownloading={String(downloadingId) === String(sheet?.reel?.id)}
        onToggleDownloads={() =>
          updateReelDownloadPreference(sheet?.reel, !sheet?.reel?.disable_download)
        }
      />
    </View>
  );
}
