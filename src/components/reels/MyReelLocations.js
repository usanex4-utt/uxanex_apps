import { useCallback, useState } from "react";
import { View, Text, Image, Pressable, ActivityIndicator, StyleSheet } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { api, absUrl } from "../../api/client";
import { EP } from "../../api/endpoints";

const PLACES_SHOWN = 3;

const placeName = (place) =>
  [place.city, place.state, place.country].filter(Boolean).join(", ");

// The creator's own videos: tap to play, with the places each one is watched from.
export default function MyReelLocations({ locations, loading }) {
  const navigation = useNavigation();
  const [reels, setReels] = useState(null);
  const [owner, setOwner] = useState({});
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const result = await api(EP.reelsMine);
      setReels(result.reels || []);
      setOwner(result.owner || {});
    } catch (_) {
      setFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const byReel = new Map((locations || []).map((item) => [String(item.reel_id), item]));
  // Watched right now first, then most played.
  const sorted = [...(reels || [])].sort((a, b) => {
    const x = byReel.get(String(a.id));
    const y = byReel.get(String(b.id));
    return (y?.live || 0) - (x?.live || 0) || (y?.plays || 0) - (x?.plays || 0);
  });

  const play = (reel) =>
    navigation.navigate("ProfileReelsViewer", {
      reels: sorted,
      startReelId: reel.id,
      isOwner: true,
      profileUser: owner,
    });

  const describe = (stats) => {
    if (loading) return "Loading locations…";
    if (!locations) return "Location data is not available right now.";
    if (!stats) return "No views from others yet.";
    return null;
  };

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Your videos by location</Text>
      {failed ? (
        <Pressable onPress={load}>
          <Text style={styles.link}>Videos could not be loaded. Tap to try again.</Text>
        </Pressable>
      ) : !reels ? (
        <ActivityIndicator color="#c77dff" />
      ) : !reels.length ? (
        <Text style={styles.meta}>You have not uploaded any videos yet.</Text>
      ) : (
        sorted.map((reel) => {
          const stats = byReel.get(String(reel.id));
          const message = describe(stats);
          return (
            <View key={reel.id} style={styles.row}>
              <Pressable
                onPress={() => play(reel)}
                style={styles.thumb}
                accessibilityRole="button"
                accessibilityLabel="Play video"
              >
                {reel.thumbnail_url ? (
                  <Image source={{ uri: absUrl(reel.thumbnail_url) }} style={StyleSheet.absoluteFill} />
                ) : null}
                <Ionicons name="play-circle" size={30} color="#fff" />
              </Pressable>
              <View style={styles.info}>
                <Text style={styles.caption} numberOfLines={1}>
                  {reel.caption || "Video"}
                </Text>
                {message ? (
                  <Text style={styles.meta}>{message}</Text>
                ) : (
                  <>
                    <Text style={styles.count}>
                      {Number(stats.plays).toLocaleString("en-IN")} plays
                      {stats.live ? <Text style={styles.live}>{`  •  ${stats.live} watching now`}</Text> : null}
                    </Text>
                    {stats.places.slice(0, PLACES_SHOWN).map((place) => (
                      <Text key={placeName(place)} style={styles.meta}>
                        {placeName(place)} — {Number(place.plays).toLocaleString("en-IN")}
                      </Text>
                    ))}
                  </>
                )}
                <Pressable
                  onPress={() => navigation.navigate("ReelDetails", { reel, isOwner: true, profileUser: owner })}
                  hitSlop={8}
                >
                  <Text style={styles.link}>All locations</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: "#111722" },
  title: { color: "#fff", fontSize: 14, fontWeight: "700", marginBottom: 8 },
  row: { flexDirection: "row", gap: 12, paddingVertical: 9 },
  thumb: {
    width: 68,
    height: 100,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#1d2533",
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1, gap: 3 },
  caption: { color: "#fff", fontSize: 13, fontWeight: "600" },
  count: { color: "#c77dff", fontSize: 12, fontWeight: "700" },
  live: { color: "#24c76a" },
  meta: { color: "#8a94a6", fontSize: 12 },
  link: { color: "#67b7ff", fontSize: 12, marginTop: 2 },
});
