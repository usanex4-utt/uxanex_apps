import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, FlatList, ActivityIndicator } from "react-native";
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

import { useReelsFeed } from "./reels/useReelsFeed";
import { useReelsPlayback } from "./reels/useReelsPlayback";
import { useReelsInteractions } from "./reels/useReelsInteractions";
import { useReelsComments } from "./reels/useReelsComments";
import { useReelsMenu } from "./reels/useReelsMenu";
import ReelsTopBar from "./reels/ReelsTopBar";
import useResponsive from "../../hooks/useResponsive";

// Base height of your bottom tab bar (without the safe-area inset).
// Adjust these to match your real tab bar.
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

  // Bottom clearance = tab bar + device safe-area (notch / gesture bar)
  const tabBarBase = isSmall
    ? TAB_BAR_SMALL
    : isLarge
    ? TAB_BAR_LARGE
    : TAB_BAR_DEFAULT;
  const bottomInset = tabBarBase + insets.bottom;

  // Top bar offset respects the notch / status bar on every device
  const topOffset = insets.top + (isSmall ? 6 : isLarge ? 12 : 8);

  // ── Hooks ───────────────────────────────────────────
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

  // ── Re-snap after height changes (rotation / resize / split-screen) ──
  // When `h` changes (orientation flip, web window resize, Android
  // split-screen), the FlatList's snapToInterval and getItemLayout
  // become stale for one frame. We re-scroll to the currently active
  // reel so paging stays exactly aligned.
  const prevHRef = useRef(0);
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

  // ── Deep link step 1: capture param ─────────────────
  useEffect(() => {
    const r = route.params?.reel;
    const id = route.params?.reelId ?? r?.id;
    if (!id) return;
    if (pendingReelRef.current?.id === id) return;
    pendingReelRef.current = { id, reel: r };
    navigation.setParams({ reel: undefined, reelId: undefined });
  }, [route.params?.reel, route.params?.reelId, navigation]);

  // ── Deep link step 2: resolve when reels loaded ─────
  useEffect(() => {
    const pending = pendingReelRef.current;
    if (!pending) return;

    const idx = feed.reels.findIndex(
      (r) => String(r.id) === String(pending.id)
    );

    if (idx >= 0) {
      pendingReelRef.current = null;
      playback.activeRef.current = { id: pending.id, index: idx };
      playback.setActive(idx);
      playback.pausedRef.current = false;
      playback.setPaused(false);

      requestAnimationFrame(() => {
        try {
          playback.listRef.current?.scrollToIndex({ index: idx, animated: false });
        } catch {
          playback.listRef.current?.scrollToOffset({ offset: h * idx, animated: false });
        }
      });
      return;
    }

    if (pending.reel) {
      dispatch(prependReelToFeed(pending.reel));
      pendingReelRef.current = { id: pending.id };
    }
  }, [feed.reels, h, dispatch, playback]);

  // ── Focus: refresh + resume + cleanup ───────────────
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      playback.focusedRef.current = true;

      const activeVideo = playback.videoRefs.current[playback.activeRef.current.id];
      if (activeVideo && !playback.pausedRef.current) {
        activeVideo.setIsMutedAsync(playback.mutedRef.current).catch(() => {});
        activeVideo.playAsync().catch(() => {});
      }

      const hasPending =
        !!pendingReelRef.current ||
        !!route.params?.reel ||
        !!route.params?.reelId;

      const stale = !feed.lastFetched || Date.now() - feed.lastFetched > 30_000;

      if (hasPending) {
        loadedOnce.current = true;
      } else if (!loadedOnce.current || route.params?.refresh || stale) {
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
      // `lastFetched` deliberately omitted — reading it should not re-run
      // the effect and briefly pause the active video on every feed refresh.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      route.params?.refresh,
      route.params?.reel,
      route.params?.reelId,
      feed.fetchPage,
      feed.loadSaved,
      navigation,
    ])
  );

  // ── Fetch follow status + reel status for active reel ─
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
          if ((interactions.followRequestVersion.current[userId] || 0) !== requestVersion) return;
          if (interactions.followPending.current[userId]) return;
          const st = d?.status || (d?.is_following ? "following" : "not_following");
          dispatch(setFollowState({ userId, state: st }));
        })
        .catch(() => {});
    }

    if (!fetchedStatus.current[r.id]) {
      fetchedStatus.current[r.id] = true;
      api(EP.reelStatus(r.id), { silent401: true })
        .then((d) => {
          if (typeof d?.rating === "number") {
            dispatch(setLiked({ id: r.id, on: d.rating >= 2 }));
          }
          if (d?.saved) dispatch(setSaved({ id: r.id, save: true }));
        })
        .catch(() => {});
    }
  }, [playback.active, feed.reels, dispatch, interactions]);

  // Show skeleton until the first fetch finishes AND the column is measured
  // (FlatList with snapToInterval/getItemLayout of 0 breaks paging)
  const showSkeleton =
    (feed.reels.length === 0 && !feed.hasAttempted) || h <= 0;

  // ── Render ──────────────────────────────────────────
  return (
    <View className="flex-1 bg-black md:bg-neutral-950 items-center">
      {/* Centered reel column: full width on phones, capped on tablets / web */}
      <View
        className="flex-1 w-full max-w-full sm:max-w-[480px] md:max-w-[520px] lg:max-w-[560px] bg-black md:border-x md:border-white/10"
        onLayout={(event) => {
          const measuredHeight = Math.round(event.nativeEvent.layout.height);
          setH((previous) =>
            Math.abs(previous - measuredHeight) > 1 ? measuredHeight : previous
          );
        }}
      >
        <ReelsTopBar
          top={topOffset}
          muted={playback.muted}
          onAdd={() => navigation.navigate("ReelUpload")}
          onToggleMute={playback.toggleMute}
        />

        {showSkeleton ? (
          <ReelSkeleton height={h} />
        ) : (
          <FlatList
            ref={playback.listRef}
            data={feed.reels}
            extraData={h}                       // ← re-render items on resize
            pagingEnabled
            snapToInterval={h}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            showsVerticalScrollIndicator={false}
            keyExtractor={(r) => String(r.id)}
            onViewableItemsChanged={playback.onViewable}
            viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
            getItemLayout={(_, i) => ({ length: h, offset: h * i, index: i })}
            onEndReachedThreshold={2}
            onEndReached={() => {
              if (feed.more && !feed.fetching.current) feed.fetchPage(false);
            }}
            windowSize={7}
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            removeClippedSubviews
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
                style={{ height: h }}
                className="justify-center items-center px-6 sm:px-10 lg:px-14"
              >
                <View className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full bg-white/10 border border-white/10 items-center justify-center mb-5 sm:mb-6">
                  <Ionicons
                    name="film-outline"
                    size={isSmall ? 28 : isLarge ? 40 : 34}
                    color="#9aa7bb"
                  />
                </View>

                <Text className="text-white text-base sm:text-lg lg:text-xl font-bold mb-1">
                  No reels yet
                </Text>

                <Text className="text-[#9aa7bb] text-[13px] sm:text-sm lg:text-[15px] text-center mb-6 sm:mb-7 max-w-[280px] sm:max-w-[340px]">
                  Be the first to share a moment with everyone.
                </Text>

                <Pressable
                  onPress={() => navigation.navigate("ReelUpload")}
                  className="h-11 sm:h-12 lg:h-14 px-6 sm:px-7 lg:px-9 rounded-full bg-brand flex-row items-center justify-center active:opacity-80"
                >
                  <Ionicons name="add" size={isLarge ? 24 : 20} color="#fff" />
                  <Text className="text-white font-bold text-sm sm:text-base lg:text-[17px] ml-1.5">
                    Create a reel
                  </Text>
                </Pressable>
              </View>
            }
            ListFooterComponent={
              feed.more && feed.reels.length > 0 ? (
                <View style={{ height: h * 0.3 }} className="items-center justify-center">
                  <ActivityIndicator color="#fff" size={isLarge ? "large" : "small"} />
                </View>
              ) : null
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
        )}
      </View>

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
      <ReelMenuSheet
        visible={sheet?.type === "menu" || sheet?.type === "report"}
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