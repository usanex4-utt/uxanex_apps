import { View, Text, Pressable, FlatList } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ReelItem from "../../../components/reels/ReelItem";

export function renderFlatList({
  playback,
  feed,
  h,
  navigation,
  focused,
  user,
  expandedCaptions,
  setExpandedCaptions,
  bottomInset,
  interactions,
  comments,
  setSheet,
  menu,
  captionsEnabled,
}) {
  return (
    <FlatList
      ref={playback.listRef}
      style={{
        flex: 1,
        width: "100%",
      }}
      contentContainerStyle={{
        padding: 0,
        margin: 0,
      }}
      data={feed.reels}
      extraData={h}
      pagingEnabled
      snapToInterval={h}
      snapToAlignment="start"
      decelerationRate="fast"
      disableIntervalMomentum
      showsVerticalScrollIndicator={false}
      keyExtractor={(r) => String(r.id)}
      onViewableItemsChanged={playback.onViewable}
      viewabilityConfig={{
        itemVisiblePercentThreshold: 50,
      }}
      getItemLayout={(_, i) => ({
        length: h,
        offset: h * i,
        index: i,
      })}
      onEndReachedThreshold={2}
      onEndReached={() => {
        if (feed.more && !feed.fetching.current) {
          feed.fetchPage(false);
        }
      }}
      // Render ahead so the next two Reel players can buffer before a swipe.
      windowSize={7}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      updateCellsBatchingPeriod={50}
      removeClippedSubviews={false}
      onScrollToIndexFailed={(info) => {
        playback.listRef.current?.scrollToOffset({
          offset: info.averageItemLength * info.index,
          animated: true,
        });

        setTimeout(() => {
          playback.listRef.current?.scrollToIndex({
            index: info.index,
            animated: true,
          });
        }, 100);
      }}
      ListEmptyComponent={
        <View
          style={{
            height: h,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 24,
          }}
        >
          <Ionicons name="film-outline" size={34} color="#9aa7bb" />

          <Text className="text-white text-base font-bold mt-4">No reels yet</Text>

          <Text className="text-[#9aa7bb] text-sm text-center mt-2">
            Be the first to share a moment with everyone.
          </Text>

          <Pressable
            onPress={() => navigation.navigate("ReelUpload")}
            className="h-11 px-6 rounded-full bg-brand flex-row items-center justify-center mt-5"
          >
            <Ionicons name="add" size={20} color="#fff" />
            <Text className="text-white font-bold ml-2">Create a reel</Text>
          </Pressable>
        </View>
      }
      renderItem={({ item, index }) => (
        <ReelItem
          item={item}
          index={index}
          active={playback.active}
          focused={focused}
          muted={playback.muted}
          paused={playback.paused}
          user={user}
          liked={feed.liked}
          saved={feed.saved}
          followStates={feed.followStates}
          expandedCaptions={expandedCaptions}
          setExpandedCaptions={setExpandedCaptions}
          progressAnim={playback.progressAnim}
          pauseAnim={playback.pauseAnim}
          pauseIcon={playback.pauseIcon}
          heartScale={playback.heartScale}
          heartOpacity={playback.heartOpacity}
          h={h}
          bottomInset={bottomInset}
          videoRefs={playback.videoRefs}
          progress={playback.progress}
          activeRef={playback.activeRef}
          lastAutoAdvanceId={playback.lastAutoAdvanceId}
          goToNext={playback.goToNext}
          autoScroll={playback.autoScroll}
          playbackSpeed={playback.playbackSpeed}
          captionsEnabled={captionsEnabled}
          handleVideoTap={interactions.handleVideoTap}
          toggleLike={(r) => interactions.setLike(r, !feed.liked[r.id])}
          openComments={comments.openComments}
          toggleSave={interactions.toggleSave}
          onRepeat={(r) => interactions.handleRepost(r)}
          onShare={(r) => interactions.handleShare(r, "direct")}
          openUser={interactions.openUser}
          toggleFollow={interactions.toggleFollow}
          setSheet={setSheet}
          notInterested={menu.notInterested}
          downloadingId={interactions.downloadingId}
        />
      )}
    />
  );
}
