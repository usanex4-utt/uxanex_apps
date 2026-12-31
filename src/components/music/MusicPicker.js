import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Modal, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { searchTracks } from "../../api/music";
import { useTrackPlayer } from "./useTrackPlayer";

export default function MusicPicker({ visible, selected, onSelect, onClose }) {
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { playingId, toggle, stop } = useTrackPlayer();

  useEffect(() => {
    if (!visible) {
      stop();
      return undefined;
    }
    let live = true;
    setLoading(true);
    const wait = setTimeout(async () => {
      try {
        const data = await searchTracks(query);
        if (live) {
          setTracks(data.tracks || []);
          setError("");
        }
      } catch (e) {
        if (live) setError(e?.message || "Songs could not load.");
      } finally {
        if (live) setLoading(false);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(wait);
    };
  }, [visible, query, stop]);

  const choose = (track) => {
    stop();
    onSelect(track);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-black/60 justify-end">
        <View className="h-[75%] bg-[#15181E] rounded-t-[28px] px-4 pt-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-white text-[18px] font-bold">Add music</Text>
            <Pressable onPress={onClose} className="w-10 h-10 items-center justify-center" accessibilityLabel="Close">
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search song or artist"
            placeholderTextColor="#707987"
            className="h-11 rounded-xl bg-[#202530] px-4 text-white mb-2"
          />
          {selected && (
            <Pressable onPress={() => choose(null)} className="py-2">
              <Text className="text-[#ff6b6b] text-[13px] font-semibold">Remove “{selected.title}”</Text>
            </Pressable>
          )}
          {loading && <ActivityIndicator color="#fff" />}
          {!!error && <Text className="text-[#ff6b6b] text-[13px] py-2">{error}</Text>}
          <FlatList
            data={tracks}
            keyExtractor={(item) => String(item.id)}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              loading || error ? null : <Text className="text-[#858B98] text-center py-8">No songs found</Text>
            }
            renderItem={({ item }) => (
              <View className="flex-row items-center py-2.5">
                <Pressable
                  onPress={() => toggle(item)}
                  className="w-12 h-12 rounded-xl bg-[#202530] items-center justify-center overflow-hidden"
                  accessibilityLabel={`Preview ${item.title}`}
                >
                  {!!item.cover_url && <Image source={{ uri: item.cover_url }} className="absolute w-full h-full" />}
                  <Ionicons name={playingId === item.id ? "pause" : "play"} size={20} color="#fff" />
                </Pressable>
                <View className="flex-1 mx-3">
                  <Text numberOfLines={1} className="text-white font-semibold text-[14px]">{item.title}</Text>
                  <Text numberOfLines={1} className="text-[#858B98] text-[12px]">{item.artist}</Text>
                </View>
                <Pressable onPress={() => choose(item)} className="px-4 py-2 rounded-full bg-[#168cff]">
                  <Text className="text-white text-[12px] font-bold">
                    {selected?.id === item.id ? "Added" : "Use"}
                  </Text>
                </Pressable>
              </View>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}
