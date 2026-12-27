import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  Modal,
  Image,
  ScrollView,
  RefreshControl,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../../api/client";
import { Avatar } from "../../../components/ui";
import SearchSkeleton from "../../../components/home/SearchSkeleton";
import ReelGridSkeleton from "../../../components/ReelGridSkeleton";
import { HINT, GRID_COLS } from "./helpers";
import { Action } from "./Action";
import { ReelCell } from "./ReelCell";

export function renderSearch({
  q,
  setQ,
  showExplore,
  reelsLoading,
  handleGridLayout,
  tileSize,
  tileHeight,
  reels,
  onViewableItemsChanged,
  viewabilityConfig,
  reelsRefreshing,
  setReelsRefreshing,
  loadReels,
  navigation,
  visibleIds,
  openReel,
  showSkeletons,
  noResults,
  isError,
  info,
  users,
  setViewer,
  openProfile,
  connect,
  accept,
  cancel,
  openChat,
  viewer,
}) {
  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top"]}>
      {/* SEARCH HEADER */}

      <View className="px-4 pt-2 pb-3">
        <Text className="text-white text-[24px] font-extrabold tracking-tight mb-3">Search</Text>

        <View className="flex-row items-center h-12 px-3.5 rounded-2xl bg-[#0f1621] border border-white/10">
          <Ionicons name="search" size={18} color="#7e8795" />

          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={HINT}
            placeholderTextColor="#5d6a80"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            className="flex-1 ml-2.5 text-white text-[15px]"
          />

          {!!q && (
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                setQ("");
              }}
              hitSlop={{
                top: 15,
                bottom: 15,
                left: 15,
                right: 15,
              }}
            >
              <Ionicons name="close-circle" size={18} color="#5d6a80" />
            </Pressable>
          )}
        </View>
      </View>

      {/* EXPLORE GRID */}

      {showExplore ? (
        reelsLoading ? (
          <ScrollView
            style={{ flex: 1 }}
            onLayout={handleGridLayout}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingBottom: 40,
            }}
          >
            <View className="flex-row items-center px-4 mb-2 mt-1">
              <Ionicons name="compass-outline" size={16} color="#247cff" />

              <Text className="text-white text-[15px] font-extrabold ml-2">Explore</Text>
            </View>

            <ReelGridSkeleton tileWidth={tileSize} tileHeight={tileHeight} />
          </ScrollView>
        ) : (
          <FlatList
            key="explore-grid"
            style={{ flex: 1 }}
            onLayout={handleGridLayout}
            data={reels}
            numColumns={GRID_COLS}
            keyExtractor={(r) => String(r.id)}
            contentContainerStyle={{
              paddingBottom: 40,
            }}
            showsVerticalScrollIndicator={false}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            removeClippedSubviews={false}
            windowSize={7}
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            refreshControl={
              <RefreshControl
                refreshing={reelsRefreshing}
                tintColor="#247cff"
                onRefresh={() => {
                  setReelsRefreshing(true);
                  loadReels();
                }}
              />
            }
            ListHeaderComponent={
              <View className="flex-row items-center justify-between px-4 mb-2 mt-1">
                <View className="flex-row items-center">
                  <Ionicons name="compass-outline" size={16} color="#247cff" />

                  <Text className="text-white text-[15px] font-extrabold ml-2">Explore</Text>
                </View>

                {reels.length > 0 && (
                  <Text className="text-[#71809a] text-[11px]">{reels.length} reels</Text>
                )}
              </View>
            }
            ListEmptyComponent={
              <View className="items-center pt-16 px-10">
                <View className="w-20 h-20 rounded-full bg-[#0a0f17] border border-white/10 items-center justify-center mb-4">
                  <Ionicons name="film-outline" size={32} color="#5d6a80" />
                </View>

                <Text className="text-white text-[17px] font-bold">No reels yet</Text>

                <Text className="text-[#71809a] text-[13px] text-center mt-1.5">
                  Be the first to share a reel with everyone.
                </Text>

                <Pressable
                  onPress={() => navigation.navigate("ReelUpload")}
                  className="mt-5 h-11 px-6 rounded-full bg-brand flex-row items-center active:opacity-80"
                >
                  <Ionicons name="add" size={18} color="#fff" />

                  <Text className="text-white font-bold ml-1.5 text-[13px]">Create a reel</Text>
                </Pressable>
              </View>
            }
            renderItem={({ item }) => (
              <ReelCell
                reel={item}
                width={tileSize}
                height={tileHeight}
                shouldPlay={visibleIds.has(item.id)}
                onPress={() => openReel(item)}
              />
            )}
          />
        )
      ) : showSkeletons ? (
        /* SEARCH SKELETON */

        <ScrollView
          contentContainerClassName="px-4 pt-1 pb-10"
          showsVerticalScrollIndicator={false}
        >
          {[...Array(6)].map((_, i) => (
            <SearchSkeleton key={i} />
          ))}
        </ScrollView>
      ) : noResults ? (
        /* NO RESULTS */

        <View className="items-center pt-12 px-10">
          <View
            className={`w-20 h-20 rounded-full bg-[#0a0f17] border items-center justify-center ${
              isError ? "border-[#ff6b6b]/40" : "border-white/10"
            }`}
          >
            <Ionicons
              name={isError ? "alert-circle-outline" : "person-outline"}
              size={30}
              color={isError ? "#ff6b6b" : "#5d6a80"}
            />
          </View>

          <Text className="text-white text-[17px] font-bold mt-5">
            {isError ? "Search failed" : "No one found"}
          </Text>

          <Text
            className={`text-[13px] text-center mt-1.5 ${
              isError ? "text-[#ff8a8a]" : "text-[#71809a]"
            }`}
          >
            {isError ? info : "Check the spelling or try their username or ID."}
          </Text>
        </View>
      ) : (
        /* PEOPLE SEARCH LIST */

        <FlatList
          key="search-list"
          data={users}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          keyExtractor={(u, i) => String(u.user_id || u.id || i)}
          contentContainerClassName="pt-1 pb-10"
          renderItem={({ item: u }) => (
            <View className="flex-row items-center mx-0 mb-0.5 p-3.5 rounded-3xl">
              <Pressable onPress={() => setViewer(u)} className="active:opacity-80">
                <View className="rounded-full p-[3px] bg-[#2f7cff]/45">
                  <View className="rounded-full p-0.5 bg-[#0f1621]">
                    <Avatar uri={u.profile_photo} name={u.name || u.username} size={50} />
                  </View>
                </View>
              </Pressable>

              <Pressable className="flex-1 mx-3.5" onPress={() => openProfile(u)}>
                <Text className="text-white text-[16px] font-bold" numberOfLines={1}>
                  {u.name || u.username}
                </Text>

                <Text className="text-[#8d96a5] text-[13px] mt-0.5" numberOfLines={1}>
                  @{u.username}
                </Text>
              </Pressable>

              <Action
                u={u}
                onConnect={connect}
                onAccept={accept}
                onCancel={cancel}
                onMessage={openChat}
              />
            </View>
          )}
        />
      )}

      {/* AVATAR VIEWER */}

      <Modal
        visible={!!viewer}
        transparent
        animationType="fade"
        onRequestClose={() => setViewer(null)}
      >
        <Pressable
          className="flex-1 bg-black/95 items-center justify-center"
          onPress={() => setViewer(null)}
        >
          <View className="w-[86%] aspect-square items-center justify-center">
            <View className="absolute w-full h-full rounded-full bg-[#2f7cff]/8" />

            <View className="absolute w-[92%] h-[92%] rounded-full bg-[#2f7cff]/10" />

            <View className="w-[80%] aspect-square rounded-full p-1.5 bg-[#2f7cff]/60">
              <View className="flex-1 rounded-full overflow-hidden bg-[#11161e] border-[5px] border-[#070b12] items-center justify-center">
                {viewer?.profile_photo ? (
                  <Image
                    source={{
                      uri: absUrl(viewer.profile_photo),
                    }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="text-white text-7xl font-extrabold">
                    {(viewer?.name || "U").charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
            </View>
          </View>

          <View className="w-44 h-4 rounded-full bg-[#2f7cff]/20 -mt-3 mb-6" />

          <Text className="text-white text-[20px] font-extrabold tracking-tight">
            {viewer?.name || viewer?.username}
          </Text>

          {viewer?.username ? (
            <View className="mt-2 px-3.5 py-1.5 rounded-full bg-white/8 border border-white/12">
              <Text className="text-[#9aa7bb] text-[13px]">@{viewer.username}</Text>
            </View>
          ) : null}

          <Text className="text-[#5d6a80] text-[12px] mt-8">Tap anywhere to close</Text>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
