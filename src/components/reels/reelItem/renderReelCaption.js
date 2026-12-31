import { View, Text, Pressable } from "react-native";
import ReposterAvatar from "../ReposterAvatar";
import { Avatar } from "../../ui";
import { textShadowStyle } from "./helpers";
import { CaptionBlock } from "./CaptionBlock";
import Marquee from "../../music/Marquee";

export function renderReelCaption({
  captionBottom,
  item,
  openUser,
  reposterAvatar,
  c,
  creatorAvatar,
  username,
  isSelf,
  toggleFollow,
  fState,
  followLabel,
  expanded,
  toggleMore,
  setExpandedCaptions,
  notInterested,
  setSheet,
  track,
}) {
  return (
    <View
      className="absolute left-3 sm:left-4 lg:left-5 right-[60px] sm:right-[72px] lg:right-[88px]"
      style={{
        bottom: captionBottom,
        zIndex: 70,
      }}
    >
      {item?.is_repost && item?.reposted_by ? (
        <Pressable
          onPress={() => openUser(item.reposted_by.user_id)}
          className="flex-row items-center mb-3 self-start max-w-full"
        >
          <ReposterAvatar
            uri={item.reposted_by.profile_photo}
            name={item.reposted_by.username || item.reposted_by.name}
            size={reposterAvatar}
          />

          <Text
            numberOfLines={1}
            className="text-white text-[11px] sm:text-[12px] lg:text-[13px] ml-2 font-semibold flex-shrink"
          >
            Reposted by @{item.reposted_by.username || "User"}
          </Text>
        </Pressable>
      ) : null}

      <View className="flex-row items-center mb-2">
        <Pressable
          onPress={() => openUser(c.user_id, item)}
          className="flex-row items-center flex-1 min-w-0 active:opacity-80"
        >
          <View className="p-0.5 rounded-full bg-white/20 border border-white/40">
            <Avatar uri={c.profile_photo} name={c.username || c.name} size={creatorAvatar} />
          </View>

          <View className="ml-2 flex-1 min-w-0">
            <Text
              className="text-white font-bold text-[13px] sm:text-[14px] lg:text-[15px]"
              numberOfLines={1}
              style={textShadowStyle}
            >
              @{username}
            </Text>

            {track ? (
              <Marquee text={`♫ ${track.title} · ${track.artist}`} style={{ color: "#fff", fontSize: 11 }} />
            ) : c.user_id ? (
              <Text
                className="text-white/55 text-[10px] sm:text-[11px] lg:text-[12px]"
                numberOfLines={1}
              >
                ID {c.user_id}
              </Text>
            ) : c.name && c.name !== c.username ? (
              <Text
                className="text-white/60 text-[10px] sm:text-[11px] lg:text-[12px]"
                numberOfLines={1}
              >
                {c.name}
              </Text>
            ) : null}
          </View>
        </Pressable>

        {!isSelf && c.user_id ? (
          <Pressable
            onPress={() => toggleFollow(c.user_id)}
            className={`ml-2 h-8 sm:h-9 lg:h-10 px-3 sm:px-4 rounded-[12px] border-[1.5px] items-center justify-center shrink-0 active:opacity-80 ${
              fState === "following"
                ? "bg-transparent border-gray-100"
                : "bg-[#247DFE] border-[#247DFE]"
            }`}
          >
            <Text className="text-white text-[11px] sm:text-[12px] lg:text-[13px] font-semibold">
              {followLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <CaptionBlock
        caption={item.caption}
        hashtags={item.hashtags}
        category={item.category}
        expanded={expanded}
        onToggleMore={toggleMore}
        onInterested={() =>
          setExpandedCaptions((prev) => ({
            ...prev,
            [item.id]: false,
          }))
        }
        onNotInterested={() => {
          if (typeof notInterested === "function") {
            notInterested(item);
          } else if (typeof setSheet === "function") {
            setSheet({
              type: "menu",
              reel: item,
            });
          }
        }}
      />
    </View>
  );
}
