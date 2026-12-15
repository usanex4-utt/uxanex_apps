import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";

const API = "https://api.freetouse.com/v3";
const QUICK_SEARCHES = ["Hindi", "Romantic", "Sad", "Lo-fi", "Indian instrumental"];

function artistNames(track) {
  return (track?.artists || [])
    .map((entry) => Array.isArray(entry) ? entry[1]?.name : entry?.name)
    .filter(Boolean)
    .join(", ") || "Independent artist";
}

export default function MusicLibraryModal({ visible, onClose, onSelect }) {
  const [query, setQuery] = useState("Hindi");
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [previewId, setPreviewId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const soundRef = useRef(null);

  const stopPreview = async () => {
    if (soundRef.current) {
      await soundRef.current.unloadAsync().catch(() => {});
      soundRef.current = null;
    }
    setPreviewId(null);
  };

  const loadTracks = async (search = query) => {
    setLoading(true);
    setError("");
    try {
      const path = search.trim()
        ? `/music/tracks/search?query=${encodeURIComponent(search.trim())}&limit=40&order=staff_order&sort=desc`
        : "/music/tracks/all?limit=40&order=staff_order&sort=desc";
      const response = await fetch(API + path);
      if (!response.ok) throw new Error(`Music service returned ${response.status}`);
      const payload = await response.json();
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      setTracks(rows.filter((track) => track?.is_premium === false && track?.files?.mp3));
      if (!rows.length) setError("No tracks found. Try another mood or keyword.");
    } catch (e) {
      setError(e?.message || "Could not load music. Check your connection.");
      setTracks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) loadTracks("Hindi");
    else stopPreview();
  }, [visible]);

  useEffect(() => () => {
    if (soundRef.current) soundRef.current.unloadAsync().catch(() => {});
  }, []);

  const togglePreview = async (track) => {
    try {
      if (previewId === track.id) {
        await stopPreview();
        return;
      }
      await stopPreview();
      const created = await Audio.Sound.createAsync(
        { uri: track.files.mp3 },
        { shouldPlay: true, volume: 1 }
      );
      soundRef.current = created.sound;
      setPreviewId(track.id);
      created.sound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) setPreviewId(null);
      });
    } catch (e) {
      setError(e?.message || "Preview could not be played.");
    }
  };

  const chooseTrack = async (track) => {
    await stopPreview();
    setSelectedId(track.id);
    onSelect({
      provider: "free_to_use",
      track_id: track.id,
      title: track.title,
      artist: artistNames(track),
      audio_url: track.files.mp3,
      cover_url: track.thumbnails?.md || track.thumbnails?.sm || null,
      attribution_url: "https://freetouse.com",
      license: "Free To Use License",
      is_premium: false,
    });
  };

  const renderTrack = ({ item }) => (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.08)",
      }}
    >
      {item.thumbnails?.sm ? (
        <Image
          source={{ uri: item.thumbnails.sm }}
          style={{ width: 52, height: 52, borderRadius: 11, backgroundColor: "#292d38" }}
        />
      ) : (
        <View style={{ width: 52, height: 52, borderRadius: 11, backgroundColor: "#292d38", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="musical-notes" size={22} color="#c4b5fd" />
        </View>
      )}
      <View style={{ flex: 1, marginLeft: 11, marginRight: 8 }}>
        <Text numberOfLines={1} style={{ color: "#fff", fontSize: 14, fontWeight: "800" }}>{item.title}</Text>
        <Text numberOfLines={1} style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>{artistNames(item)}</Text>
        <Text style={{ color: "#7c83a0", fontSize: 10, marginTop: 3 }}>Free track · {Math.round(item.duration || 0)} sec</Text>
      </View>
      <Pressable
        onPress={() => togglePreview(item)}
        style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "#28233e", alignItems: "center", justifyContent: "center", marginRight: 6 }}
      >
        <Ionicons name={previewId === item.id ? "pause" : "play"} size={18} color="#c4b5fd" />
      </Pressable>
      <Pressable
        onPress={() => chooseTrack(item)}
        style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: "#7c3aed" }}
      >
        <Text style={{ color: "#fff", fontSize: 12, fontWeight: "800" }}>Use</Text>
      </Pressable>
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#090b12", paddingTop: 48, paddingHorizontal: 17 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <View>
            <Text style={{ color: "#fff", fontSize: 22, fontWeight: "900" }}>Music Library</Text>
            <Text style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>Find a soundtrack for your Moment</Text>
          </View>
          <Pressable onPress={onClose} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#202330", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="close" size={23} color="#fff" />
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#171a25", borderRadius: 14, paddingHorizontal: 13, marginBottom: 12 }}>
          <Ionicons name="search" size={19} color="#9ca3af" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => loadTracks(query)}
            returnKeyType="search"
            placeholder="Search Hindi, romantic, lo-fi..."
            placeholderTextColor="#777f91"
            style={{ flex: 1, color: "#fff", paddingVertical: 13, paddingHorizontal: 9 }}
          />
          <Pressable onPress={() => loadTracks(query)}><Text style={{ color: "#c4b5fd", fontWeight: "800" }}>Search</Text></Pressable>
        </View>

        <FlatList
          horizontal
          data={QUICK_SEARCHES}
          keyExtractor={(item) => item}
          showsHorizontalScrollIndicator={false}
          style={{ maxHeight: 42, flexGrow: 0, marginBottom: 10 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => { setQuery(item); loadTracks(item); }}
              style={{ paddingHorizontal: 13, paddingVertical: 9, borderRadius: 20, backgroundColor: query === item ? "#6d35c7" : "#1a1d29", marginRight: 8 }}
            >
              <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{item}</Text>
            </Pressable>
          )}
        />

        {loading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color="#c4b5fd" size="large" />
            <Text style={{ color: "#9ca3af", marginTop: 12 }}>Finding free tracks...</Text>
          </View>
        ) : error ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="musical-notes-outline" size={42} color="#8b7bb8" />
            <Text style={{ color: "#cbd0dc", textAlign: "center", marginTop: 12 }}>{error}</Text>
            <Pressable onPress={() => loadTracks(query)} style={{ marginTop: 16, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: "#6d35c7", borderRadius: 12 }}>
              <Text style={{ color: "#fff", fontWeight: "800" }}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={tracks}
            keyExtractor={(item) => item.id}
            renderItem={renderTrack}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={<Text style={{ color: "#9ca3af", textAlign: "center", marginTop: 28 }}>No free tracks found for this search.</Text>}
          />
        )}

        <View style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)" }}>
          <Text style={{ color: "#9ca3af", fontSize: 10, lineHeight: 15 }}>
            Music by Free To Use. Free tracks only; show title, artist and provider attribution. Free access is subject to non-commercial license terms. USANEX must obtain a commercial license before production use.
          </Text>
          <Pressable onPress={() => Linking.openURL("https://freetouse.com/license")}>
            <Text style={{ color: "#c4b5fd", fontSize: 11, fontWeight: "700", marginTop: 5 }}>View music license</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
