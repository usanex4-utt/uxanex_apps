
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, FlatList } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch } from "react-redux";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

import ReelSkeleton from "../../components/reels/ReelSkeleton";
import ReelItem from "../../components/reels/ReelItem";
import {
  ReelCommentsSheet,
  ReelMenuSheet,
} from "../../components/reels/ReelSheets";

import {
  setLiked,
  setSaved,
  setFollowState,
  prependReelToFeed,
} from "../../store/slices/reelsSlice";

import CreateSheet from "../../components/CreateSheet";
import { useReelsFeed } from "./reels/useReelsFeed";
import { useReelsPlayback } from "./reels/useReelsPlayback";
import { useReelsInteractions } from "./reels/useReelsInteractions";
import { useReelsComments } from "./reels/useReelsComments";
import { useReelsMenu } from "./reels/useReelsMenu";
import ReelsTopBar from "./reels/ReelsTopBar";
import useResponsive from "../../hooks/useResponsive";

const TAB_BAR_SMALL = 52;
const TAB_BAR_DEFAULT = 56;
const TAB_BAR_LARGE = 64;

export default function ReelsScreen({ navigation }) {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { isSmall, isLarge } = useResponsive();

  const [h, setH] = useState(0);
  const [focused, setFocused] = useState(true);
  const [sheet, setSheet] = useState(null);
  const [expandedCaptions, setExpandedCaptions] = useState({});
  const [createSheetVisible, setCreateSheetVisible] = useState(false);

  const tabBarBase = isSmall
    ? TAB_BAR_SMALL
    : isLarge
      ? TAB_BAR_LARGE
      : TAB_BAR_DEFAULT;

  const bottomInset = tabBarBase + insets.bottom;
  const topOffset = insets.top + (isSmall ? 6 : isLarge ? 12 : 8);

  // HOOKS
  const feed = useReelsFeed(user);
  const playback = useReelsPlayback({ reels: feed.reels });

  const interactions = useReelsInteractions({
    liked: feed.liked,
    saved: feed.saved,
    followStates: feed.followStates,
    user,
    navigation,
    playHeartAnim: playback.playHeartAnim,
    togglePauseRef: playback.togglePauseRef,
  });

  const comments = useReelsComments({ sheet, setSheet });
  const menu = useReelsMenu({ setSheet });

  const loadedOnce = useRef(false);
  const pendingReelRef = useRef(null);
  const fetchedStatus = useRef({});
  const fetchedFollow = useRef({});
  const prevHRef = useRef(0);

  // RESNAP AFTER HEIGHT CHANGE
  useEffect(() => {
    if (
      prevHRef.current > 0 &&
      h > 0 &&
      prevHRef.current !== h &&
      playback.listRef.current
    ) {
      const idx = playback.activeRef.current.index || 0;

      requestAnimationFrame(() => {
        playback.listRef.current?.scrollToOffset({
          offset: h * idx,
          animated: false,
        });
      });
    }

    prevHRef.current = h;
  }, [h, playback]);

  // DEEP LINK STEP 1
  useEffect(() => {
    const r = route.params?.reel;
    const id = route.params?.reelId ?? r?.id;

    if (!id) return;
    if (pendingReelRef.current?.id === id) return;

    pendingReelRef.current = { id, reel: r };

    navigation.setParams({
      reel: undefined,
      reelId: undefined,
    });
  }, [route.params?.reel, route.params?.reelId, navigation]);

  // DEEP LINK STEP 2
  useEffect(() => {
    const pending = pendingReelRef.current;
    if (!pending) return;

    const idx = feed.reels.findIndex(
      (r) => String(r.id) === String(pending.id)
    );

    if (idx >= 0) {
      pendingReelRef.current = null;

      playback.activeRef.current = {
        id: pending.id,
        index: idx,
      };

      playback.setActive(idx);
      playback.pausedRef.current = false;
      playback.setPaused(false);

      requestAnimationFrame(() => {
        try {
          playback.listRef.current?.scrollToIndex({
            index: idx,
            animated: false,
          });
        } catch {
          playback.listRef.current?.scrollToOffset({
            offset: h * idx,
            animated: false,
          });
        }
      });

      return;
    }

    if (pending.reel) {
      dispatch(prependReelToFeed(pending.reel));
      pendingReelRef.current = { id: pending.id };
    }
  }, [feed.reels, h, dispatch, playback]);

  // FOCUS / REFRESH / CLEANUP
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      playback.focusedRef.current = true;

      const activeVideo =
        playback.videoRefs.current[playback.activeRef.current.id];

      if (activeVideo && !playback.pausedRef.current) {
        activeVideo
          .setIsMutedAsync(playback.mutedRef.current)
          .catch(() => { });

        activeVideo.playAsync().catch(() => { });
      }

      const hasPending =
        !!pendingReelRef.current ||
        !!route.params?.reel ||
        !!route.params?.reelId;

      const stale =
        !feed.lastFetched ||
        Date.now() - feed.lastFetched > 30000;

      if (hasPending) {
        loadedOnce.current = true;
      } else if (
        !loadedOnce.current ||
        route.params?.refresh ||
        stale
      ) {
        loadedOnce.current = true;
        feed.fetchPage(true);
        navigation.setParams({ refresh: undefined });
      }

      feed.loadSaved();

      return () => {
        setFocused(false);
        playback.focusedRef.current = false;
        playback.silenceAllVideos();
        playback.flushWatch();
      };
    }, [
      route.params?.refresh,
      route.params?.reel,
      route.params?.reelId,
      feed.fetchPage,
      feed.loadSaved,
      navigation,
    ])
  );

  // FETCH ACTIVE REEL STATUS
  useEffect(() => {
    const r = feed.reels[playback.active];
    if (!r) return;

    const c = r.creator || {};

    if (c.user_id && !fetchedFollow.current[c.user_id]) {
      const userId = c.user_id;

      fetchedFollow.current[userId] = true;

      const requestVersion =
        interactions.followRequestVersion.current[userId] || 0;

      api(EP.followStatus(userId), { silent401: true })
        .then((d) => {
          if (
            (interactions.followRequestVersion.current[userId] || 0) !==
            requestVersion
          ) {
            return;
          }

          if (interactions.followPending.current[userId]) return;

          const st =
            d?.status ||
            (d?.is_following ? "following" : "not_following");

          dispatch(setFollowState({ userId, state: st }));
        })
        .catch(() => { });
    }

    if (!fetchedStatus.current[r.id]) {
      fetchedStatus.current[r.id] = true;

      api(EP.reelStatus(r.id), { silent401: true })
        .then((d) => {
          if (typeof d?.rating === "number") {
            dispatch(
              setLiked({
                id: r.id,
                on: d.rating >= 2,
              })
            );
          }

          if (d?.saved) {
            dispatch(setSaved({ id: r.id, save: true }));
          }
        })
        .catch(() => { });
    }
  }, [playback.active, feed.reels, dispatch, interactions]);

  // LOADING STATE
  const showSkeleton =
    (feed.reels.length === 0 && !feed.hasAttempted) || h <= 0;

  const handleCreatePick = (type) => {
    setCreateSheetVisible(false);
    if (type === "reel") navigation.navigate("ReelUpload");
    else if (type === "post") navigation.navigate("MomentCreate", { initialType: "image", publishAs: "post" });
    else if (type === "moment") navigation.navigate("MomentCreate", { initialType: "image" });
    else if (type === "edit-profile") navigation.navigate("Profile", { me: true, edit: Date.now() });
  };

  // MAIN RENDER
  return (
    <View className="flex-1 bg-black md:bg-neutral-950 items-center">

      {/* REEL COLUMN */}
      <View className="flex-1 w-full max-w-full sm:max-w-[480px] md:max-w-[520px] lg:max-w-[560px] bg-black md:border-x md:border-white/10">

        {/* TOP BAR */}
        <ReelsTopBar
          top={topOffset}
          muted={playback.muted}
          onAdd={() => setCreateSheetVisible(true)}
          onToggleMute={playback.toggleMute}
        />

        {/* MEASURED REEL AREA */}
        <View
          style={{
            flex: 1,
            minHeight: 0,
            width: "100%",
            position: "relative",
            overflow: "hidden",
            backgroundColor: "#000",
          }}
          onLayout={(event) => {
            const measuredHeight = Math.round(
              event.nativeEvent.layout.height
            );

            setH((previous) =>
              Math.abs(previous - measuredHeight) > 1
                ? measuredHeight
                : previous
            );
          }}
        >
          {showSkeleton ? (
            <ReelSkeleton height={h} />
          ) : (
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
              windowSize={7}
              initialNumToRender={4}
              maxToRenderPerBatch={4}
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
                  <Ionicons
                    name="film-outline"
                    size={34}
                    color="#9aa7bb"
                  />

                  <Text className="text-white text-base font-bold mt-4">
                    No reels yet
                  </Text>

                  <Text className="text-[#9aa7bb] text-sm text-center mt-2">
                    Be the first to share a moment with everyone.
                  </Text>

                  <Pressable
                    onPress={() => navigation.navigate("ReelUpload")}
                    className="h-11 px-6 rounded-full bg-brand flex-row items-center justify-center mt-5"
                  >
                    <Ionicons name="add" size={20} color="#fff" />
                    <Text className="text-white font-bold ml-2">
                      Create a reel
                    </Text>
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
                  handleVideoTap={interactions.handleVideoTap}
                  toggleLike={(r) =>
                    interactions.setLike(r, !feed.liked[r.id])
                  }
                  openComments={comments.openComments}
                  toggleSave={interactions.toggleSave}
                  onRepeat={(r) => interactions.handleRepost(r)}
                  onShare={(r) =>
                    interactions.handleShare(r, "direct")
                  }
                  openUser={interactions.openUser}
                  toggleFollow={interactions.toggleFollow}
                  setSheet={setSheet}
                  notInterested={menu.notInterested}
                  downloadingId={interactions.downloadingId}
                />
              )}
            />
          )}
        </View>
      </View>

      <CreateSheet
        visible={createSheetVisible}
        onClose={() => setCreateSheetVisible(false)}
        onPick={handleCreatePick}
      />

      {/* COMMENTS SHEET */}
      <ReelCommentsSheet
        visible={sheet?.type === "comments"}
        sheet={sheet}
        openUser={interactions.openUser}
        onClose={() => setSheet(null)}
        likeComment={comments.likeComment}
        setReplyTo={comments.setReplyTo}
        replyTo={comments.replyTo}
        comments={comments.comments}
        cLoading={comments.cLoading}
        draft={comments.draft}
        setDraft={comments.setDraft}
        sendComment={comments.sendComment}
        deleteComment={comments.deleteComment}
        user={user}
      />

      {/* MENU SHEET */}
      <ReelMenuSheet
        visible={
          sheet?.type === "menu" ||
          sheet?.type === "report"
        }
        sheet={sheet}
        setSheet={setSheet}
        onClose={() => setSheet(null)}
        notInterested={menu.notInterested}
        report={menu.report}
        remove={menu.remove}
        download={interactions.handleDownload}
        user={user}
      />

    </View>
  );
}
