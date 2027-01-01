import { View, Text, Pressable, Image, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export function renderPostGallery({
  maxContent,
  topBarH,
  setPostGalleryOpen,
  fs,
  selectedPostAsset,
  setPostEditorOpen,
  isLandscape,
  height,
  contentWidth,
  galleryLoading,
  setZoomPreview,
  setMultiSelect,
  setSelectedPostAssets,
  multiSelect,
  cols,
  galleryAssets,
  loadMorePostGalleryAssets,
  galleryLoadingMore,
  tileSize,
  setSelectedMode,
  setMode,
  selectedPostAssets,
  togglePostAsset,
  zoomPreview,
}) {
  return (
    <View className="flex-1 items-center bg-black">
      <SafeAreaView
        className="flex-1 bg-black"
        style={{ width: "100%", maxWidth: maxContent }}
        edges={["top", "bottom", "left", "right"]}
      >
        <View
          className="h-14 flex-row items-center justify-between px-3"
          style={{ height: topBarH }}
        >
          <Pressable
            onPress={() => setPostGalleryOpen(false)}
            className="h-11 w-11 items-start justify-center"
          >
            <Ionicons name="close" size={26} color="#fff" />
          </Pressable>
          <Text className="font-bold text-white" style={{ fontSize: fs(17) }}>
            New post
          </Text>
          <Pressable
            onPress={() => {
              if (!selectedPostAsset) return;
              setPostGalleryOpen(false);
              setPostEditorOpen(true);
            }}
            disabled={!selectedPostAsset}
            className="min-w-[54px] items-end py-2.5"
          >
            <Text
              className={`font-bold text-[#168CFF] ${!selectedPostAsset ? "opacity-40" : ""}`}
              style={{ fontSize: fs(16) }}
            >
              Next
            </Text>
          </Pressable>
        </View>

        <View style={{ flex: 1, flexDirection: isLandscape ? "row" : "column" }}>
          {/* Preview */}
          <View
            className="mx-3 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black"
            style={
              isLandscape
                ? { flex: 1, marginBottom: 8 }
                : { height: Math.min(height * 0.42, contentWidth - 24) }
            }
          >
            {selectedPostAsset?.uri ? (
              <Image
                source={{ uri: selectedPostAsset.uri }}
                className="h-full w-full"
                resizeMode="contain"
              />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Ionicons name="image-outline" size={40} color="#666" />
                <Text className="mt-2 text-xs text-neutral-500">
                  {galleryLoading ? "Loading photos…" : "No photos found"}
                </Text>
              </View>
            )}
            <Pressable
              onPress={() => setZoomPreview(true)}
              className="absolute bottom-3.5 right-3.5 h-10 w-10 items-center justify-center rounded-full bg-black/60"
            >
              <Ionicons name="expand-outline" size={18} color="#fff" />
            </Pressable>
          </View>

          {/* Grid */}
          <View style={{ flex: 1 }}>
            <View className="h-12 flex-row items-center justify-between px-4">
              <Pressable className="flex-row items-center gap-1.5">
                <Text className="font-bold text-white" style={{ fontSize: fs(14) }}>
                  Recent
                </Text>
                <Ionicons name="chevron-down" size={15} color="#fff" />
              </Pressable>
              <Pressable
                onPress={() => {
                  setMultiSelect((v) => !v);
                  setSelectedPostAssets(selectedPostAsset ? [selectedPostAsset] : []);
                }}
              >
                <Text className="font-semibold text-white" style={{ fontSize: fs(14) }}>
                  {multiSelect ? "Done" : "Select"}
                </Text>
              </Pressable>
            </View>

            <FlatList
              key={`cols-${cols}`}
              className="flex-1 px-3"
              data={[{ id: "__camera_tile__" }, ...galleryAssets]}
              numColumns={cols}
              keyExtractor={(item, index) => item.id || item.uri || String(index)}
              onEndReached={loadMorePostGalleryAssets}
              onEndReachedThreshold={0.6}
              ListFooterComponent={
                galleryLoadingMore ? (
                  <Text className="p-3.5 text-center text-xs text-neutral-400">
                    Loading more photos…
                  </Text>
                ) : null
              }
              renderItem={({ item }) => {
                if (item.id === "__camera_tile__") {
                  return (
                    <View style={{ width: tileSize, aspectRatio: 1, padding: 2 }}>
                      <Pressable
                        className="h-full w-full items-center justify-center rounded-xl border border-white/10 bg-white/5"
                        onPress={() => {
                          setPostGalleryOpen(false);
                          setSelectedMode("post");
                          setMode("photo");
                        }}
                      >
                        <Ionicons name="camera-outline" size={26} color="#fff" />
                        <Text className="mt-1 text-xs text-white">Camera</Text>
                      </Pressable>
                    </View>
                  );
                }
                const selected = selectedPostAssets.some(
                  (a) => a.id === item.id || a.uri === item.uri,
                );
                return (
                  <Pressable
                    style={{ width: tileSize, aspectRatio: 1, padding: 2 }}
                    onPress={() => togglePostAsset(item)}
                  >
                    <Image
                      source={{ uri: item.uri }}
                      className="h-full w-full rounded-xl bg-neutral-900"
                    />
                    {selected && (
                      <View className="absolute right-2.5 top-2.5 h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-white bg-[#168CFF]">
                        <Ionicons name="checkmark" size={13} color="#fff" />
                      </View>
                    )}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
        {/* Bottom plate */}
        <View className="absolute bottom-4 self-center flex-row items-center rounded-full bg-[#171A1F] px-2">
          {["post", "moment", "reel"].map((item) => (
            <Pressable
              key={item}
              className="px-3 py-2.5"
              onPress={() => {
                if (item === "post") return;
                setSelectedMode(item);
                setMode(item === "reel" ? "video" : "photo");
                setPostGalleryOpen(false);
              }}
            >
              <Text className={`text-[12px] font-extrabold tracking-widest ${item === "post" ? "text-white" : "text-white/45"}`}>
                {item.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>

      {zoomPreview && (
        <Pressable
          className="absolute top-0 right-0 bottom-0 left-0 z-20 items-center justify-center bg-black"
          onPress={() => setZoomPreview(false)}
        >
          <Pressable
            className="absolute right-4 top-12 z-[21] h-11 w-11 items-center justify-center"
            onPress={() => setZoomPreview(false)}
          >
            <Ionicons name="close" size={26} color="#fff" />
          </Pressable>
          {selectedPostAsset?.uri && (
            <Image
              source={{ uri: selectedPostAsset.uri }}
              className="h-full w-full"
              resizeMode="contain"
            />
          )}
        </Pressable>
      )}
    </View>
  );
}
