import { useCallback, useState } from "react";
import { View, Text, ActivityIndicator, Linking, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { getSessionToken } from "../../api/client";
import { CPP_API } from "../../screens/main/reelDetailsScreen/helpers";
import MyReelLocations from "./MyReelLocations";

const REFRESH_MS = 15000;

// Where Reels are being played, from viewers' IP location.
// With a reelId it shows one Reel, otherwise all of the signed-in creator's Reels.
export default function LocationStats({ reelId }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  // Refreshes only while the screen is open.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      let timer;
      setData(null);
      setFailed(false);

      const load = async () => {
        try {
          const token = await getSessionToken();
          const path = reelId ? `${encodeURIComponent(String(reelId))}/locations` : "locations";
          const response = await fetch(`${CPP_API}/api/reels/${path}`, {
            headers: {
              Accept: "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });
          const result = await response.json();
          if (!response.ok || !result?.success) {
            throw new Error(`HTTP ${response.status}: ${result?.detail || "no location data"}`);
          }
          if (!active) return;
          setData(result);
          setFailed(false);
        } catch (error) {
          console.warn("[LocationStats]", error?.message || error);
          if (active) setFailed(true);
        }
        if (active) timer = setTimeout(load, REFRESH_MS);
      };

      load();
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [reelId]),
  );

  const renderPlaces = (places, countKey, empty) =>
    places?.length ? (
      places.map((place, index) => (
        <View key={`${place.city}-${place.state}-${place.country}`} style={styles.row}>
          <Text style={styles.rank}>{index + 1}</Text>
          <View style={styles.place}>
            <Text style={styles.name}>{place.city || place.state || place.country}</Text>
            <Text style={styles.meta}>{[place.state, place.country].filter(Boolean).join(", ")}</Text>
          </View>
          <Text style={styles.count}>{Number(place[countKey] || 0).toLocaleString("en-IN")}</Text>
        </View>
      ))
    ) : (
      <Text style={styles.meta}>{empty}</Text>
    );

  const stats = (
    <View style={styles.box}>
      <View style={styles.heading}>
        <View style={[styles.dot, !data && styles.dotOff]} />
        <Text style={styles.title}>Live now</Text>
        <Text style={styles.meta}>
          {data ? `${data.live_total} viewers, last ${data.live_window_minutes} min` : ""}
        </Text>
      </View>
      {!data ? (
        failed ? (
          <Text style={styles.meta}>Location data is not available right now.</Text>
        ) : (
          <ActivityIndicator color="#c77dff" />
        )
      ) : (
        <>
          {renderPlaces(data.live, "viewers", "No one is watching right now.")}
          <View style={[styles.heading, styles.second]}>
            <Ionicons name="location-outline" size={17} color="#c77dff" />
            <Text style={styles.title}>Top locations (plays)</Text>
          </View>
          {renderPlaces(data.top, "plays", "Plays will appear here as people watch.")}
        </>
      )}
      {/* <Text style={styles.note}>Approximate location based on the viewer's internet connection.</Text>
      <Text style={styles.link} onPress={() => Linking.openURL("https://db-ip.com")}>
        IP Geolocation by DB-IP
      </Text> */}
    </View>
  );

  if (reelId) return stats;

  // The video list stays usable even when location data cannot be loaded.
  return (
    <>
      {stats}
      <MyReelLocations locations={data?.reels} loading={!data && !failed} />
    </>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: "#111722" },
  heading: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 8 },
  second: { marginTop: 16 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#24c76a" },
  dotOff: { backgroundColor: "#4b5565" },
  title: { color: "#fff", fontSize: 14, fontWeight: "700", flexGrow: 1 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 7, gap: 10 },
  rank: { color: "#8a94a6", width: 20, fontSize: 12 },
  place: { flex: 1 },
  name: { color: "#fff", fontSize: 13, fontWeight: "600" },
  meta: { color: "#8a94a6", fontSize: 12 },
  count: { color: "#c77dff", fontSize: 14, fontWeight: "700" },
  note: { color: "#8a94a6", fontSize: 11, marginTop: 12 },
  link: { color: "#67b7ff", fontSize: 11, marginTop: 4 },
});
