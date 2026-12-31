import { View, Text, Pressable, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Avatar } from "../../ui";
import { when, timeLeft } from "../momentUtils";
import { QuickStatusAction } from "./QuickStatusAction";
import Marquee from "../../music/Marquee";
import MuteButton from "../../music/MuteButton";

export function renderViewerHeader({
  viewerTopInset,
  onClose,
  owner,
  current,
  canFollowOwner,
  toggleOwnerFollow,
  ownerFollowLoading,
  ownerFollowing,
  isMine,
  moreOpen,
  handleBurstPress,
  burstScale,
  muted,
  track,
  activeQuickAction,
  setActiveQuickAction,
  setMuted,
  setMoreOpen,
  archive,
  share,
  askDelete,
  hideMoment,
  report,
}) {
  return (
    <View
      className="absolute left-3 right-3 z-20 flex-row items-center"
      style={{ top: viewerTopInset + 22 }}
    >
      <Pressable
        onPress={onClose}
        hitSlop={14}
        className="mr-2 w-10 h-10 items-center justify-center"
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Ionicons name="arrow-back" size={26} color="#fff" />
      </Pressable>

      <Avatar uri={owner?.profile_photo} name={owner?.name || owner?.username} size={36} />

      <View className="ml-3 flex-1">
        <Text className="text-white font-bold text-[14px]" numberOfLines={1}>
          {owner?.name || owner?.username || "Moment"}
        </Text>

        <Text className="text-white/70 text-[11px]">
          {when(current.created_at)}
          {current.expires_at ? `  ·  ${timeLeft(current.expires_at)}` : ""}
        </Text>
        {track && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ flex: 1 }}>
              <Marquee text={`♫ ${track.title} · ${track.artist}`} style={{ color: "#fff", fontSize: 11 }} />
            </View>
            <MuteButton muted={muted} onPress={() => setMuted((value) => !value)} />
          </View>
        )}
      </View>

      {canFollowOwner && (
        <Pressable
          onPress={toggleOwnerFollow}
          disabled={ownerFollowLoading}
          accessibilityRole="button"
          accessibilityLabel={ownerFollowing ? "Following" : "Follow"}
          style={{
            minWidth: ownerFollowing ? 80 : 66,
            height: 30,
            paddingHorizontal: 10,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 8,
            backgroundColor: ownerFollowing ? "#000000" : "#247DFE",
            borderWidth: ownerFollowing ? 1.3 : 1,
            borderColor: ownerFollowing ? "rgba(255,255,255,0.72)" : "#247DFE",
            opacity: ownerFollowLoading ? 0.65 : 1,
          }}
        >
          <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>
            {ownerFollowLoading ? "..." : ownerFollowing ? "Following" : "Follow"}
          </Text>
        </Pressable>
      )}

      {isMine && !moreOpen && (
        <Pressable
          onPress={handleBurstPress}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Coming soon"
          style={{
            width: 38,
            height: 40,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 2,
            transform: [{ translateX: -4 }],
          }}
        >
          <Animated.View
            style={{
              width: 34,
              height: 34,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ scale: burstScale }],
            }}
          >
            <Ionicons name="trending-up" size={32} color="#FFFFFF" />
          </Animated.View>
        </Pressable>
      )}

      {moreOpen ? (
        <View
          style={{
            position: "absolute",
            right: 0,
            top: 48,
            flexDirection: "column",
            alignItems: "center",
            gap: 9,
            padding: 8,
            borderRadius: 25,
            backgroundColor: "rgba(8, 12, 22, 0.66)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.15)",
          }}
        >
          <QuickStatusAction
            icon={muted ? "volume-high-outline" : "volume-mute-outline"}
            label={muted ? "Unmute" : "Mute"}
            active={activeQuickAction === "mute"}
            onPressIn={() => setActiveQuickAction("mute")}
            onPressOut={() => setActiveQuickAction(null)}
            onPress={() => {
              setMuted((value) => !value);
              setMoreOpen(false);
            }}
          />
          {isMine && (
            <QuickStatusAction
              icon="archive-outline"
              label="Archive"
              active={activeQuickAction === "archive"}
              onPressIn={() => setActiveQuickAction("archive")}
              onPressOut={() => setActiveQuickAction(null)}
              onPress={() => {
                setActiveQuickAction(null);
                archive();
              }}
            />
          )}
          <QuickStatusAction
            icon="share-social-outline"
            label="Share"
            active={activeQuickAction === "share"}
            onPressIn={() => setActiveQuickAction("share")}
            onPressOut={() => setActiveQuickAction(null)}
            onPress={() => {
              setMoreOpen(false);
              share();
            }}
          />
          {isMine ? (
            <QuickStatusAction
              icon="trash-outline"
              label="Delete"
              active={activeQuickAction === "delete"}
              onPressIn={() => setActiveQuickAction("delete")}
              onPressOut={() => setActiveQuickAction(null)}
              onPress={() => {
                setMoreOpen(false);
                setActiveQuickAction(null);
                askDelete();
              }}
            />
          ) : (
            <>
              <QuickStatusAction
                icon="eye-off-outline"
                label="Hide"
                active={activeQuickAction === "hide"}
                onPressIn={() => setActiveQuickAction("hide")}
                onPressOut={() => setActiveQuickAction(null)}
                onPress={hideMoment}
              />
              <QuickStatusAction
                icon="flag-outline"
                label="Report"
                active={activeQuickAction === "report"}
                onPressIn={() => setActiveQuickAction("report")}
                onPressOut={() => setActiveQuickAction(null)}
                onPress={() => {
                  setMoreOpen(false);
                  report();
                }}
              />
            </>
          )}
          <Pressable
            onPress={() => {
              setMoreOpen(false);
              setActiveQuickAction(null);
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close status actions"
            style={{
              width: 30,
              height: 24,
              alignItems: "center",
              justifyContent: "center",
              marginTop: 1,
            }}
          >
            <Ionicons name="chevron-up" size={19} color="rgba(255,255,255,0.9)" />
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => setMoreOpen(true)}
          hitSlop={12}
          className="w-10 h-10 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Open status actions"
        >
          <View
            style={{
              width: 22,
              height: 18,
              justifyContent: "space-between",
              alignItems: "flex-end",
            }}
          >
            <View style={{ width: 22, height: 2, borderRadius: 2, backgroundColor: "#fff" }} />
            <View style={{ width: 16, height: 2, borderRadius: 2, backgroundColor: "#fff" }} />
            <View style={{ width: 11, height: 2, borderRadius: 2, backgroundColor: "#fff" }} />
          </View>
        </Pressable>
      )}
    </View>
  );
}
