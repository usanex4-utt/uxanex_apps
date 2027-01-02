import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

export default function SavedScreen({ navigation }) {
  const [tab, setTab] = useState("reels");
  const [reels, setReels] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [reelResult, postResult] = await Promise.allSettled([
      api(EP.reelsSaved),
      api(EP.postsSaved),
    ]);
    if (reelResult.status === "fulfilled") {
      setReels(Array.isArray(reelResult.value?.reels) ? reelResult.value.reels : []);
    }
    if (postResult.status === "fulfilled") {
      setPosts(Array.isArray(postResult.value?.posts) ? postResult.value.posts : []);
    }
    if (reelResult.status === "rejected" && postResult.status === "rejected") {
      setError("Saved items could not be loaded. Please try again.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", load);
    load();
    return unsubscribe;
  }, [navigation, load]);

  const items = tab === "reels" ? reels : posts;
  const openItem = (item) => {
    if (tab === "reels") {
      navigation.navigate("ProfileReelsViewer", {
        reels,
        startReelId: item.id,
      });
    } else {
      navigation.navigate("PostDetails", { post: item });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#05070b]" edges={["top"]}>
      <View className="h-14 flex-row items-center px-4 border-b border-white/10">
        <Pressable onPress={() => navigation.goBack()} className="w-10 h-10 items-start justify-center">
          <Ionicons name="arrow-back" size={25} color="#fff" />
        </Pressable>
        <Text className="flex-1 text-center text-white text-[18px] font-bold">Saved</Text>
        <Pressable onPress={() => navigation.navigate("CreatePost")} className="w-10 h-10 items-end justify-center">
          <Ionicons name="add" size={28} color="#fff" />
        </Pressable>
      </View>

      <View className="flex-row mx-4 mt-4 mb-3 rounded-xl bg-[#15171c] p-1">
        <Pressable
          onPress={() => setTab("reels")}
          className={`flex-1 h-10 rounded-lg items-center justify-center ${tab === "reels" ? "bg-[#292c33]" : ""}`}
        >
          <Text className={`font-semibold ${tab === "reels" ? "text-white" : "text-[#9298a3]"}`}>Reels ({reels.length})</Text>
        </Pressable>
        <Pressable
          onPress={() => setTab("posts")}
          className={`flex-1 h-10 rounded-lg items-center justify-center ${tab === "posts" ? "bg-[#292c33]" : ""}`}
        >
          <Text className={`font-semibold ${tab === "posts" ? "text-white" : "text-[#9298a3]"}`}>Posts ({posts.length})</Text>
        </Pressable>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#fff" size="large" />
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="cloud-offline-outline" size={38} color="#8b929e" />
          <Text className="text-white text-center mt-3">{error}</Text>
          <Pressable onPress={load} className="mt-4 px-5 py-2 rounded-full bg-[#242832]">
            <Text className="text-white font-semibold">Retry</Text>
          </Pressable>
        </View>
      ) : items.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="bookmark-outline" size={48} color="#777f8d" />
          <Text className="text-white text-lg font-bold mt-4">No saved {tab === "reels" ? "Reels" : "Posts"} yet</Text>
          <Text className="text-[#9298a3] text-center mt-2">Items you save will appear here.</Text>
        </View>
      ) : (
        <ScrollView contentContainerClassName="pb-8">
          <View className="flex-row flex-wrap">
            {items.map((item, index) => {
              const uri = tab === "reels"
                ? (item.thumbnail_url || item.thumbnail || item.cover_url || item.video_thumbnail)
                : (item.media_url || item.media?.[0]?.url);
              return (
                <Pressable
                  key={String(item.id ?? index)}
                  onPress={() => openItem(item)}
                  className="w-1/3 p-[1px]"
                >
                  <View className="aspect-[0.78] bg-[#171a20] items-center justify-center">
                    {uri ? (
                      <Image source={{ uri }} className="w-full h-full" resizeMode="cover" />
                    ) : (
                      <Ionicons name={tab === "reels" ? "play-square-outline" : "image-outline"} size={32} color="#7f8793" />
                    )}
                    {tab === "reels" && (
                      <>
                        <View className="absolute bottom-2 left-2 flex-row items-center rounded-md bg-black/65 px-2 py-1">
                          <Ionicons name="eye-outline" size={13} color="#fff" />
                          <Text className="text-white text-[11px] font-semibold ml-1">
                            {Number(item.views_count ?? item.view_count ?? item.views ?? 0).toLocaleString()}
                          </Text>
                        </View>
                        <View className="absolute bottom-2 right-2">
                          <Ionicons name="play" size={17} color="#fff" />
                        </View>
                      </>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
