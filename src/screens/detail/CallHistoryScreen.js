
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useCall } from "../../context/CallContext";
import { Avatar } from "../../components/ui";

export default function CallHistoryScreen({ navigation, route }) {
  const { getCallHistory } = useCall();
  const filterPeerId = route?.params?.peerId
    ? Number(route.params.peerId)
    : null;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async (refresh = false) => {
    try {
      setError("");
      if (refresh) setRefreshing(true);
      else setLoading(true);

      const result = await getCallHistory(100);
      setItems(result);
    } catch (err) {
      setError(err?.message || "Unable to load call history.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getCallHistory]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredItems = useMemo(() => {
    if (!filterPeerId) return items;
    return items.filter(
      item => Number(item.peer_id) === filterPeerId
    );
  }, [items, filterPeerId]);

  const formatDuration = (seconds) => {
    const total = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(total / 60);
    const remaining = total % 60;
    return `${minutes}:${String(remaining).padStart(2, "0")}`;
  };

  const renderItem = ({ item }) => {
    const outgoing = item.direction === "outgoing";
    const missed = ["missed", "rejected", "no_answer", "timeout"].includes(
      String(item.status || "").toLowerCase()
    );

    return (
      <View className="flex-row items-center px-4 py-3.5 border-b border-white/5">
        <Avatar uri={item.peer_photo} name={item.peer_name} size={48} />

        <View className="flex-1 ml-3">
          <Text className="text-white font-bold text-[15px]" numberOfLines={1}>
            {item.peer_name || `User ${item.peer_id}`}
          </Text>

          <View className="flex-row items-center mt-1">
            <Ionicons
              name={outgoing ? "arrow-up-outline" : "arrow-down-outline"}
              size={14}
              color={missed ? "#ff6b6b" : outgoing ? "#55b8ff" : "#43d9a3"}
            />
            <Text className="text-[#a0a0a0] text-xs ml-1">
              {outgoing ? "Outgoing" : "Incoming"} ·{" "}
              {item.call_type === "video" ? "Video" : "Voice"} ·{" "}
              {item.status || "Unknown"}
            </Text>
          </View>

          <Text className="text-[#777] text-[11px] mt-1">
            {item.created_at
              ? new Date(item.created_at).toLocaleString()
              : ""}
          </Text>
        </View>

        <Text className="text-[#c5c5c5] text-xs">
          {formatDuration(item.duration)}
        </Text>
      </View>
    );
  };

  return (
    <View className="flex-1 bg-black">
      <View className="h-[60px] flex-row items-center px-4 border-b border-white/10">
        <Pressable onPress={() => navigation.goBack()} className="mr-4">
          <Ionicons name="arrow-back" size={24} color="white" />
        </Pressable>
        <Text className="text-white text-lg font-bold">
          {filterPeerId ? "Contact Call History" : "Call History"}
        </Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#a78bfa" size="large" />
          <Text className="text-[#999] mt-3">Loading call history...</Text>
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="alert-circle-outline" size={40} color="#ff6b6b" />
          <Text className="text-white mt-3 text-center">{error}</Text>
          <Pressable
            onPress={() => loadHistory()}
            className="mt-4 px-5 py-3 rounded-xl bg-[#28213d]"
          >
            <Text className="text-white font-bold">Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item, index) => String(item.id ?? index)}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadHistory(true)}
              tintColor="#a78bfa"
            />
          }
          ListEmptyComponent={
            <View className="items-center justify-center mt-28 px-6">
              <Ionicons name="call-outline" size={48} color="#666" />
              <Text className="text-white font-semibold mt-4">
                No call history
              </Text>
              <Text className="text-[#888] text-center mt-2">
                Your incoming and outgoing calls will appear here.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
